import frontMatter from 'front-matter'
import fs from 'fs/promises'
import path from 'path'
import { mergeDeepRight } from 'ramda'
import { v4 as uuid } from '@lukeed/uuid/secure'

import { contentTypes } from '../constants.js'
import { compareReadingOrder } from '../utils.js'
import { resolveInside } from '../utils/paths.js'
import { createRenderer } from '../render/pipeline.js'

/**
 * Reads a JSON file and returns its content as an object.
 *
 * @param {string} filePath - The path of the file.
 * @param {Object} defaultValue - The default value to return if the file does not exist or is empty.
 * @returns {Promise<Object>} A promise that resolves to the content of the file as an object.
 */
export async function readJsonFileWithDefaults(filePath, defaultValue = {}) {
	try {
		const content = await fs.readFile(filePath, 'utf-8')
		const result = JSON.parse(content)
		return mergeDeepRight(defaultValue, result)
	} catch (error) {
		// File does not exist, return the default value
		if (error.code === 'ENOENT') return defaultValue
		// Re-throw the error if it is not about the non-existence of the file
		throw error
	}
}

/**
 * Extracts order, title, and file type from a given file name.
 *
 * @param {string} name - The name of the file.
 * @returns {Object} An object containing the order (null if not present), title, and file type.
 */
export function getInfoFromName(name) {
	const pattern = new RegExp(/^((\d+)-)?(.*)\.(\w+)$/)
	const match = name.match(pattern)

	if (!match) return { order: null, title: name }
	const order = match[2] ? Number(match[2]) : null
	const title = match[3]
	const ext = match[4]

	const type = contentTypes[ext] ?? ext

	return { order, title, type }
}

/**
 * Reads a markdown file and extracts the content and metadata.
 *
 * @param {string} filePath - The path of the file.
 * @returns {Promise<Object>} The front matter (`metadata`), the body (`content`) and the raw file `text`.
 */
export async function readMarkdownFile(filePath) {
	const text = await fs.readFile(filePath, 'utf-8')
	const { attributes, body } = frontMatter(text)

	return {
		metadata: attributes,
		content: body,
		text
	}
}

/**
 * Whether a file exists inside the book folder (symlinks resolved, no escaping via ../).
 *
 * @param {string} source - Book folder
 * @param {string} file - Path relative to it
 * @returns {boolean} - True for an existing file inside the folder
 */
function isInsideFolder(source, file) {
	try {
		resolveInside(source, file)
		return true
	} catch {
		return false
	}
}

/**
 * Process special assets referenced in the metadata like cover images.
 *
 * @param {Object} book - The book object with metadata.
 * @param {string} source - The base directory of the book.
 * @returns {Object} The updated book object with special assets included.
 */
export function processSpecialAssets(book, source) {
	const cover = book.metadata.cover
	if (typeof cover !== 'string' || !isInsideFolder(source, cover)) return book

	const existing = book.assets.find((asset) => asset.file === cover)
	if (existing) {
		existing.id = 'cover-image'
	} else {
		const ext = path.extname(cover).substring(1).toLowerCase()
		book.assets.push({ file: cover, id: 'cover-image', type: contentTypes[ext] ?? 'image/png' })
	}
	return book
}

/**
 * Create a new empty book with optional metadata
 *
 * @param {Object} metadata - Initial metadata for the book
 * @returns {Object} A new book object
 */
export function createBook(metadata = {}) {
	return {
		metadata: {
			title: metadata.title || 'Untitled Book',
			author: metadata.author || 'Unknown Author',
			language: metadata.language || 'en',
			...metadata
		},
		contents: [],
		assets: [],
		id: uuid()
	}
}

/**
 * Warns when metadata names a cover image that is not among the book's assets.
 * The loader only adds the cover as an asset when the file exists.
 *
 * @param {Object} book - The book to check
 * @returns {Array<Object>} - Zero or one warning
 */
function missingCoverWarnings(book) {
	const cover = book.metadata?.cover
	if (typeof cover !== 'string') return []
	if ((book.assets ?? []).some((asset) => asset.file === cover)) return []
	return [{ type: 'asset', file: cover, message: `Cover image ${cover} not found` }]
}

const STYLESHEET = /\.css$/i

/**
 * The entries of `config.styles` that are stylesheets of the book (CSS files among its assets),
 * in order. Anything else is skipped; validateBook reports it.
 *
 * @param {Object} book - Book
 * @returns {string[]} - Book-relative stylesheet paths
 */
export function bookStyles(book) {
	const styles = book.config?.styles
	if (!Array.isArray(styles)) return []
	const assets = new Set((book.assets ?? []).map((asset) => asset.file))
	return styles.filter((file) => STYLESHEET.test(file) && assets.has(file))
}

/**
 * Warns about a `config.styles` that is not a list, and each entry that is not a stylesheet of
 * the book.
 *
 * @param {Object} book - The book to check
 * @returns {Array<Object>} - Warnings
 */
function styleWarnings(book) {
	const styles = book.config?.styles
	if (styles === undefined) return []
	if (!Array.isArray(styles)) {
		return [{ type: 'config', message: 'config.styles must be a list of stylesheet paths' }]
	}
	const valid = new Set(bookStyles(book))
	return styles
		.filter((file) => !valid.has(file))
		.map((file) => ({
			type: 'config',
			file,
			message: `config.styles lists ${file}, which is not a stylesheet in the book`
		}))
}

const BROKEN_LINK_MESSAGES = {
	'file-not-found': 'which does not exist',
	'fragment-not-found': 'but that heading does not exist',
	'outside-book': 'which is outside the book',
	'figure-not-found': 'which is not a figure or table in the book'
}

/** Render warnings validate reports: charts and JSON stories (not, say, a missing Mermaid CLI). */
const REPORTED_SOURCES = new Set(['chart', 'story'])

/**
 * Renders every page to find links and images that point nowhere, and charts that cannot be
 * drawn. Mermaid diagrams are not rendered; only references to them are checked.
 *
 * @param {Object} book - Book with contents and assets
 * @returns {Array<Object>} - One warning per broken link or image
 */
function brokenLinkWarnings(book) {
	if (!book.contents?.length) return []
	const renderer = createRenderer({ target: 'site', book, mermaid: { command: null } })
	return book.contents.flatMap((item) => {
		const { brokenLinks, warnings } = renderer.render(item)
		const links = brokenLinks.map(({ href, reason }) => ({
			type: 'link',
			file: item.file,
			href,
			message: `${item.file} links to ${href}, ${BROKEN_LINK_MESSAGES[reason]}`
		}))
		// charts that cannot be drawn; Mermaid is not run here, so its warnings would only mislead
		return [...links, ...warnings.filter((warning) => REPORTED_SOURCES.has(warning.source))]
	})
}

/**
 * Validate a book object
 *
 * @param {Object} book - The book to validate
 * @returns {Object} Validation results
 */
export function validateBook(book) {
	const results = {
		isValid: true,
		issues: [],
		warnings: []
	}

	// Check for required metadata
	if (!book.metadata?.title) {
		results.isValid = false
		results.issues.push({
			type: 'metadata',
			field: 'title',
			message: 'Book title is required'
		})
	}

	// Check for content
	if (!book.contents || book.contents.length === 0) {
		results.isValid = false
		results.issues.push({
			type: 'content',
			message: 'Book has no content'
		})
	} else {
		// Check for content issues
		book.contents.forEach((content, index) => {
			if (!content.file) {
				results.warnings.push({
					type: 'content',
					index,
					message: 'Content item has no file path'
				})
			}

			if (!content.title) {
				results.warnings.push({
					type: 'content',
					index,
					file: content.file,
					message: 'Content item has no title'
				})
			}
		})
	}

	results.warnings.push(
		...missingCoverWarnings(book),
		...styleWarnings(book),
		...(book.warnings ?? []),
		...brokenLinkWarnings(book)
	)
	return results
}

/**
 * Clean up a book's content (fix formatting, normalize structure)
 *
 * @param {Object} book - The book to clean
 * @param {Object} options - Cleaning options
 * @returns {Object} The cleaned book
 */
export function cleanBook(book, options = {}) {
	// Create a deep copy to avoid mutations
	const cleanedBook = JSON.parse(JSON.stringify(book))

	// Clean up metadata
	if (cleanedBook.metadata) {
		// Ensure consistent language code format
		if (cleanedBook.metadata.language) {
			cleanedBook.metadata.language = cleanedBook.metadata.language.toLowerCase().trim()
		}

		// Trim string fields
		for (const [key, value] of Object.entries(cleanedBook.metadata)) {
			if (typeof value === 'string') {
				cleanedBook.metadata[key] = value.trim()
			}
		}
	}

	// Clean up content
	if (cleanedBook.contents) {
		cleanedBook.contents = cleanedBook.contents.map((content) => {
			// Ensure all contents have a title
			if (!content.title && content.file) {
				const basename = path.basename(content.file, path.extname(content.file))
				content.title = basename.replace(/^\d+-/, '').replace(/-/g, ' ')
			}

			// Fix markdown content if present
			if (content.content && content.type === 'md') {
				// Fix common markdown issues (example: ensure consistent heading styles)
				content.content = content.content.replace(/^=(=+)$/gm, (m) => '#'.repeat(m.length))

				// Fix double blank lines
				content.content = content.content.replace(/\n{3,}/g, '\n\n')
			}

			return content
		})

		// Re-order contents if needed
		if (options.reorder !== false) {
			cleanedBook.contents.sort(compareReadingOrder)
			cleanedBook.contents = cleanedBook.contents.map((item, index) => ({
				...item,
				order: index + 1
			}))
		}
	}

	return cleanedBook
}

export default {
	createBook,
	validateBook,
	cleanBook,
	processSpecialAssets,
	readMarkdownFile,
	getInfoFromName,
	readJsonFileWithDefaults
}
