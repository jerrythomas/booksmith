import fs from 'fs/promises'
import path from 'path'
import { mergeDeepRight } from 'ramda'
import ignore from 'ignore'

import { CONFIG_FILE, DEFAULTS } from '../constants.js'
import { compareReadingOrder, excludeFile, humanise } from '../utils.js'
import { buildNav, navFromSummary, SUMMARY_FILE } from './nav.js'
import { getInfoFromName, readMarkdownFile, processSpecialAssets } from './book.js'

const LANDING_PAGES = ['README.md', 'index.md']
const IGNORE_FILE = '.booksmithignore'
const DEFAULT_IGNORES = ['.*', 'node_modules/', 'dist/']
const ATX_H1 = /^#[ \t]+(.+?)[ \t]*#*[ \t]*$/m
const SETEXT_H1 = /^(\S[^\n]*)\n=+[ \t]*$/m

/**
 * Returns the text of the first level-1 heading in a Markdown body, if any.
 *
 * @param {string} markdown - Markdown body (front matter already removed)
 * @returns {string|undefined} - Heading text
 */
export function firstHeading(markdown) {
	const match = markdown.match(ATX_H1) ?? markdown.match(SETEXT_H1)
	return match?.[1].trim()
}

/**
 * Builds the ignore matcher: dotfiles and dot-folders (.git, .booksmith), node_modules, dist,
 * plus any patterns in the book's .booksmithignore (gitignore syntax).
 *
 * @param {string} source - Absolute book folder
 * @returns {Promise<import('ignore').Ignore>} - Matcher for `/`-separated relative paths
 */
async function ignoreRules(source) {
	// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- fixed file name inside the book folder
	const patterns = await fs.readFile(path.join(source, IGNORE_FILE), 'utf8').catch(() => '')
	return ignore().add(DEFAULT_IGNORES).add(patterns)
}

/**
 * Files contributed by one directory entry: itself, its folder's files, or nothing if ignored.
 *
 * @param {string} source - Absolute book folder
 * @param {string} relative - Entry path relative to the book folder
 * @param {import('fs').Dirent} entry - Directory entry
 * @param {import('ignore').Ignore} rules - Ignore matcher
 * @returns {Promise<string[]>|string[]} - Relative file paths
 */
function entryFiles(source, relative, entry, rules) {
	if (entry.isDirectory()) {
		// eslint-disable-next-line no-use-before-define -- walk and entryFiles recurse into each other
		return rules.ignores(`${relative}/`) ? [] : walk(source, relative, rules)
	}
	return entry.isFile() && !rules.ignores(relative) ? [relative] : []
}

/**
 * Walks a folder of the book, skipping ignored files and never descending into ignored folders.
 * Symlinks are skipped, so the walk cannot leave the book folder.
 *
 * @param {string} source - Absolute book folder
 * @param {string} folder - Relative folder to walk ('' for the root)
 * @param {import('ignore').Ignore} rules - Ignore matcher
 * @returns {Promise<string[]>} - Relative file paths
 */
async function walk(source, folder, rules) {
	// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- folder comes from this walk, inside the book folder
	const entries = await fs.readdir(path.join(source, folder), { withFileTypes: true })
	const nested = await Promise.all(
		entries.map((entry) =>
			entryFiles(source, folder ? `${folder}/${entry.name}` : entry.name, entry, rules)
		)
	)
	return nested.flat()
}

/**
 * Lists the files of a book folder, relative to it, minus ignored files and book.json.
 *
 * @param {string} source - Absolute book folder
 * @returns {Promise<Array<Object>>} - `{ file, order, title, type }` per file
 */
async function listFiles(source) {
	const files = await walk(source, '', await ignoreRules(source))
	return files
		.filter((file) => file !== CONFIG_FILE)
		.map((file) => ({ file, ...getInfoFromName(path.posix.basename(file)) }))
		.filter((item) => !excludeFile(item))
}

/**
 * Stable id of a content item: its path relative to the book folder, without the extension.
 * It is the join key for annotations and changesets, so front matter cannot override it.
 *
 * @param {string} file - `/`-separated relative path
 * @returns {string} - Content id, e.g. `02-architecture/01-data-flow`
 */
export function contentId(file) {
	return file.replace(/\.(md|markdown)$/i, '')
}

/**
 * Reads every Markdown file into a content item: its front matter becomes item fields and
 * the body becomes `content`.
 *
 * @param {string} source - Absolute book folder
 * @param {Array<Object>} items - Markdown file entries
 * @returns {Promise<Array<Object>>} - Content items in reading order, numbered from 1
 */
async function readContents(source, items) {
	const contents = await Promise.all(
		items.map(async (item) => {
			// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- item.file comes from readdir of the book folder
			const { metadata, content, text } = await readMarkdownFile(path.join(source, item.file))
			const title = metadata.title ?? firstHeading(content) ?? humanise(item.title)
			return {
				...item,
				...metadata,
				id: contentId(item.file),
				title,
				content,
				// what was read, so saving an unchanged page can write back the exact bytes
				frontMatter: { ...metadata },
				loaded: { text, body: content, frontMatter: { ...metadata } }
			}
		})
	)
	return contents.sort(compareReadingOrder).map((item, index) => ({ ...item, order: index + 1 }))
}

/**
 * Derives a book title: the first heading of the root landing page, else its front matter
 * `title` (a JSON story's page has no heading), else the folder name.
 *
 * @param {Array<Object>} contents - Content items
 * @param {string} source - Absolute book folder
 * @returns {string} - Title
 */
function deriveTitle(contents, source) {
	const landing = contents.find((item) => LANDING_PAGES.includes(item.file))
	return (
		(landing && (firstHeading(landing.content) ?? landing.frontMatter?.title)) ||
		path.basename(source)
	)
}

/**
 * Navigation for the loaded contents: from SUMMARY.md when the book has one at its root,
 * otherwise from the folder structure.
 *
 * @param {Array<Object>} contents - Content items in reading order
 * @returns {{ contents: Array<Object>, nav: Array<Object>, warnings: Array<Object> }} - Final
 *   contents (SUMMARY.md removed and reordered when it applies), nav tree and warnings
 */
function navigation(contents) {
	const summary = contents.find((item) => item.file === SUMMARY_FILE)
	if (!summary) return { contents, nav: buildNav({ contents }), warnings: [] }
	return navFromSummary(
		summary.content,
		contents.filter((item) => item !== summary)
	)
}

/**
 * Loads any folder of Markdown files as a Book. `book.json` is optional; when present its
 * metadata overrides the values derived from the folder.
 *
 * @param {string} root - Book folder
 * @returns {Promise<Object>} - Book with `source`, `metadata`, `contents` and `assets`
 */
export async function loadFolder(root) {
	// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- the caller's own book folder
	const source = path.resolve(root)
	const files = await listFiles(source)
	const markdown = files.filter((item) => item.type === 'md')
	if (markdown.length === 0) throw new Error(`No markdown files found in ${root}`)

	const contents = await readContents(source, markdown)
	// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- fixed file name inside the book folder
	const configText = await fs.readFile(path.join(source, CONFIG_FILE), 'utf8').catch(() => null)
	const config = configText === null ? {} : JSON.parse(configText)
	const derived = { metadata: { title: deriveTitle(contents, source) } }

	const book = {
		...mergeDeepRight(mergeDeepRight(DEFAULTS, derived), config),
		source,
		...navigation(contents),
		assets: files.filter((item) => item.type !== 'md')
	}
	// what was read, so saving unchanged metadata leaves book.json (or its absence) alone
	book.loaded = { config: configText, metadata: structuredClone(book.metadata) }
	return processSpecialAssets(book, source)
}
