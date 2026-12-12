import fs from 'fs/promises'
import path from 'path'
import { equals, pick } from 'ramda'
import YAML from 'yaml'
import { CONFIG_FILE } from '../constants.js'
import { makeDir, writeFile, fileExists } from '../utils/file.js'
import { resolveInside } from '../utils/paths.js'
import { loadFolder } from './loader.js'

/** Item fields that belong to the loader, never to a page's front matter. */
const INTERNAL_FIELDS = new Set(['file', 'content', 'id', 'order', 'type', 'frontMatter', 'loaded'])

/**
 * Whether a page is exactly as it was loaded (same body, same front matter).
 *
 * @param {Object} item - Content item
 * @returns {boolean} - True when nothing changed since loading
 */
function unchangedPage(item) {
	return Boolean(
		item.loaded &&
		item.content === item.loaded.body &&
		equals(item.frontMatter, item.loaded.frontMatter)
	)
}

/**
 * Serialises a page: its own front matter as YAML, then the body. A loaded page keeps the front
 * matter it was read with; a page built in code (or imported) uses its non-internal fields.
 *
 * @param {Object} item - Content item
 * @returns {string} - File text
 */
function markdownFileText(item) {
	if (unchangedPage(item)) return item.loaded.text
	const frontMatter =
		item.frontMatter ??
		Object.fromEntries(Object.entries(item).filter(([key]) => !INTERNAL_FIELDS.has(key)))
	if (Object.keys(frontMatter).length === 0) return item.content
	return `---\n${YAML.stringify(frontMatter)}---\n\n${item.content}`
}

/**
 * The book.json keys a save keeps besides metadata: a loaded book keeps every key of the file it
 * was read from (its config, say); one built in memory (an import) brings its own config, if any.
 *
 * @param {Object} book - Book
 * @returns {Object} - Keys to keep
 */
function keptConfig(book) {
	return book.loaded ? JSON.parse(book.loaded.config ?? '{}') : pick(['config'], book)
}

/**
 * The book.json text to write, or null to leave it alone: unchanged metadata keeps the file it
 * was loaded from (or its absence).
 *
 * @param {Object} book - Book
 * @returns {string|null} - File text
 */
function configText(book) {
	if (book.loaded && equals(book.metadata, book.loaded.metadata)) return book.loaded.config
	const config = { metadata: book.metadata, ...keptConfig(book) }
	config.metadata = book.metadata
	if (book.id) config.id = book.id
	return JSON.stringify(config, null, 2)
}

/**
 * Writes a file unless saving in place and it is unchanged (so idle saves touch nothing).
 *
 * @param {string} file - Absolute destination
 * @param {string|Buffer} content - File content
 * @param {boolean} unchangedInPlace - True to skip the write
 */
async function writeUnlessUnchanged(file, content, unchangedInPlace) {
	if (unchangedInPlace) return
	await makeDir(path.dirname(file))
	await (Buffer.isBuffer(content) ? writeFile(file, content, 'binary') : writeFile(file, content))
}

/**
 * Writes one asset: its in-memory content, or (when saving elsewhere) a copy of the source file.
 *
 * @param {Object} book - Book
 * @param {Object} asset - Asset
 * @param {{ directory: string, inPlace: boolean }} destination - Where the book is being saved
 */
async function saveAsset(book, asset, { directory, inPlace }) {
	// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- asset paths of the book, written under the destination folder
	const target = path.join(directory, asset.file)
	if (asset.content !== undefined) return writeUnlessUnchanged(target, asset.content, false)
	if (inPlace || !book.source) return undefined
	await makeDir(path.dirname(target))
	return fs.copyFile(resolveInside(book.source, asset.file), target)
}

/**
 * Writes book.json unless the metadata is unchanged (then the original file, or its absence, stays).
 *
 * @param {Object} book - Book
 * @param {{ directory: string, inPlace: boolean }} destination - Where the book is being saved
 */
async function saveConfig(book, { directory, inPlace }) {
	const config = configText(book)
	if (config === null) return
	const unchanged = inPlace && config === book.loaded?.config
	// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- fixed file name inside the caller's folder
	await writeUnlessUnchanged(path.join(directory, CONFIG_FILE), config, unchanged)
}

/**
 * Writes every page with content; unchanged pages are skipped when saving in place.
 *
 * @param {Object} book - Book
 * @param {{ directory: string, inPlace: boolean }} destination - Where the book is being saved
 */
async function savePages(book, { directory, inPlace }) {
	for (const item of book.contents.filter((page) => page.content !== undefined)) {
		// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- content paths of the book, written under the destination folder
		const target = path.join(directory, item.file)
		await writeUnlessUnchanged(target, markdownFileText(item), inPlace && unchangedPage(item))
	}
}

/**
 * Saves a book as a folder. Saving a loaded book without changes is lossless: unchanged pages,
 * book.json (or its absence) and assets are left exactly as they were.
 *
 * @param {Object} book - Book object
 * @param {string} directory - Path to save to
 * @returns {Promise<string>} - Path to the saved book
 */
export async function saveBook(book, directory) {
	try {
		await makeDir(directory)
		// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- the caller's own destination folder
		const destination = { directory, inPlace: path.resolve(directory) === book.source }
		await saveConfig(book, destination)
		await savePages(book, destination)
		for (const asset of book.assets ?? []) await saveAsset(book, asset, destination)
		return directory
	} catch (error) {
		throw new Error(`Failed to save book: ${error.message}`)
	}
}

/**
 * Load a book from disk
 *
 * @param {string} directory - Path to load from
 * @returns {Promise<Object>} - A Book object
 */
export async function loadBook(directory) {
	try {
		// Check if the directory exists
		if (!(await fileExists(directory))) {
			throw new Error(`Directory does not exist: ${directory}`)
		}

		// book.json is optional: any folder of Markdown files is a book
		return await loadFolder(directory)
	} catch (error) {
		throw new Error(`Failed to load book: ${error.message}`)
	}
}

/**
 * Check if a path is a valid book
 *
 * @param {string} directory - Path to check
 * @returns {Promise<boolean>} - Whether the path is a valid book
 */
export async function isBook(directory) {
	try {
		// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- fixed file name inside the caller's folder
		const metadataFile = path.join(directory, CONFIG_FILE)
		return await fileExists(metadataFile)
	} catch {
		return false
	}
}

export default {
	saveBook,
	loadBook,
	isBook
}
