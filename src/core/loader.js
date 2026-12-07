import fs from 'fs/promises'
import path from 'path'
import { mergeDeepRight } from 'ramda'

import { CONFIG_FILE, DEFAULTS } from '../constants.js'
import { itemSorter, excludeFile } from '../utils.js'
import {
	getInfoFromName,
	readJsonFileWithDefaults,
	readMarkdownFile,
	processSpecialAssets
} from './book.js'

const LANDING_PAGES = ['README.md', 'index.md']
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
 * Turns a file name stem into a readable title: separators become spaces and the first letter
 * is capitalised (`chapter-one` → `Chapter one`).
 *
 * @param {string} stem - File name without numeric prefix and extension
 * @returns {string} - Title
 */
export function humanise(stem) {
	const words = stem.replace(/[-_]+/g, ' ').trim()
	return words.charAt(0).toUpperCase() + words.slice(1)
}

/**
 * Path of a directory entry relative to the book folder, with `/` separators.
 *
 * @param {string} source - Absolute book folder
 * @param {import('fs').Dirent} entry - Entry returned by readdir of that folder
 * @returns {string} - Relative path
 */
function relativePath(source, entry) {
	// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- readdir entry inside the book folder; isFile() excludes symlinks
	const absolute = path.join(entry.parentPath, entry.name)
	return path.relative(source, absolute).split(path.sep).join('/')
}

/**
 * Lists the files of a book folder, relative to it, minus excluded files and book.json.
 *
 * @param {string} source - Absolute book folder
 * @returns {Promise<Array<Object>>} - `{ file, order, title, type }` per file
 */
async function listFiles(source) {
	const entries = await fs.readdir(source, { withFileTypes: true, recursive: true })
	return entries
		.filter((entry) => entry.isFile() && entry.name !== CONFIG_FILE)
		.map((entry) => ({ file: relativePath(source, entry), ...getInfoFromName(entry.name) }))
		.filter((item) => !excludeFile(item))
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
			const { metadata, content } = await readMarkdownFile(path.join(source, item.file))
			const title = metadata.title ?? firstHeading(content) ?? humanise(item.title)
			return { ...item, ...metadata, title, content }
		})
	)
	return contents.sort(itemSorter).map((item, index) => ({ ...item, order: index + 1 }))
}

/**
 * Derives a book title: the first heading of the root landing page, else the folder name.
 *
 * @param {Array<Object>} contents - Content items
 * @param {string} source - Absolute book folder
 * @returns {string} - Title
 */
function deriveTitle(contents, source) {
	const landing = contents.find((item) => LANDING_PAGES.includes(item.file))
	return (landing && firstHeading(landing.content)) || path.basename(source)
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
	const config = await readJsonFileWithDefaults(path.join(source, CONFIG_FILE), {})
	const derived = { metadata: { title: deriveTitle(contents, source) } }

	const book = {
		...mergeDeepRight(mergeDeepRight(DEFAULTS, derived), config),
		source,
		contents,
		assets: files.filter((item) => item.type !== 'md')
	}
	return processSpecialAssets(book, source)
}
