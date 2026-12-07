import frontMatter from 'front-matter'
import fs from 'fs/promises'
import path from 'path'
import { mergeDeepRight } from 'ramda'
import { v4 as uuid } from '@lukeed/uuid/secure'

import { CONFIG_FILE, DEFAULTS, contentTypes } from '../constants.js'
import { itemSorter, excludeFile } from '../utils.js'
import { fileExists } from '../utils/file.js'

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
 * @returns {Promise<Object>} A promise that resolves to an object containing the metadata and content.
 */
export async function readMarkdownFile(filePath) {
	const content = await fs.readFile(filePath, 'utf-8')
	const { attributes, body } = frontMatter(content)

	return {
		metadata: attributes,
		content: body
	}
}

/**
 * Process special assets referenced in the metadata like cover images.
 *
 * @param {Object} book - The book object with metadata.
 * @param {string} source - The base directory of the book.
 * @returns {Object} The updated book object with special assets included.
 */
export async function processSpecialAssets(book, source) {
	const cover = book.metadata.cover
	if (typeof cover !== 'string' || !(await fileExists(path.join(source, cover)))) return book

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
 * Scans a book folder and returns its content and assets.
 *
 * @param {string} source - The path of the folder to scan.
 * @returns {Promise<Object>} A promise that resolves to an object containing the content and assets of the book.
 */
export async function scanBookFolder(source) {
	const book = await readJsonFileWithDefaults(path.join(source, CONFIG_FILE), DEFAULTS)
	let files = await fs.readdir(source, { withFileTypes: true, recursive: true })

	files = files
		.filter((file) => file.name !== CONFIG_FILE && !file.isDirectory())
		.map((file) => ({
			file: path.join(path.relative(source, file.parentPath), file.name),
			...getInfoFromName(file.name)
		}))
		.filter((item) => !excludeFile(item))

	book.source = path.resolve(source)
	book.contents = []
	book.assets = []

	for (const item of files) {
		const filePath = path.join(source, item.file)

		if (item.type === 'md') {
			const { metadata, content } = await readMarkdownFile(filePath)
			book.contents.push({ ...item, ...metadata, content })
		} else {
			book.assets.push(item)
		}
	}

	book.contents = book.contents
		.sort((a, b) => itemSorter(a, b))
		.map((item, index) => ({ ...item, order: index + 1 }))

	// Process special assets like cover images
	await processSpecialAssets(book, source)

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

	results.warnings.push(...missingCoverWarnings(book))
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
			cleanedBook.contents.sort((a, b) => itemSorter(a, b))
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
	scanBookFolder,
	processSpecialAssets,
	readMarkdownFile,
	getInfoFromName,
	readJsonFileWithDefaults
}
