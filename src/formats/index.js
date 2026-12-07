import path from 'path'
// import fs from 'fs'
// import { fileURLToPath } from 'url'

// Import format modules
import epub from './epub/index.js'
import site from './site/index.js'

// Define supported formats
const formats = {
	epub,
	site
}

// Add more formats here as they're implemented
// formats.markdown = await import('./markdown/index.js').default
// formats.pdf = await import('./pdf/index.js').default

/**
 * Determine the format of a file based on extension
 *
 * @param {string} filePath - Path to the file
 * @returns {string|null} - The format name or null if not recognized
 */
export function detectFormat(filePath) {
	const ext = path.extname(filePath).toLowerCase()

	switch (ext) {
		case '.epub':
			return 'epub'
		case '.md':
		case '.markdown':
			return 'markdown'
		case '.pdf':
			return 'pdf'
		case '.docx':
		case '.doc':
			return 'word'
		default:
			return null
	}
}

/**
 * Import a book from a supported format
 *
 * @param {string} source - Path to the source file or directory
 * @param {Object} options - Import options
 * @returns {Promise<Object>} - A Book object
 */
export async function importBook(source, options = {}) {
	// Detect format if not explicitly provided
	const format = options.format || detectFormat(source)

	if (!format) {
		throw new Error(`Unsupported format for source: ${source}`)
	}

	// Get the appropriate format handler
	const handler = formats[format]

	if (!handler || !handler.importBook) {
		throw new Error(`No import support for format: ${format}`)
	}

	// Import the book
	const book = await handler.importBook(source, options)
	return book
}

/**
 * Export a book to a supported format
 *
 * @param {Object} book - Book object
 * @param {string} destination - Destination path
 * @param {Object} options - Export options
 * @returns {Promise<string>} - Path to the output file
 */
export async function exportBook(book, destination, options = {}) {
	// Detect format if not explicitly provided
	const format = options.format || detectFormat(destination)

	if (!format) {
		throw new Error(`Unsupported format for destination: ${destination}`)
	}

	// Get the appropriate format handler
	const handler = formats[format]

	if (!handler || !handler.exportBook) {
		throw new Error(`No export support for format: ${format}`)
	}

	// Export the book
	const output = await handler.exportBook(book, destination, options)
	return output
}

/**
 * Get a list of supported formats
 *
 * @param {string} operation - The operation ('import' or 'export')
 * @returns {Array<string>} - List of supported formats
 */
export function getSupportedFormats(operation = null) {
	if (!operation) {
		return Object.keys(formats)
	}

	return Object.entries(formats)
		.filter(([, handler]) => handler[`${operation}Book`])
		.map(([format]) => format)
}

export default {
	importBook,
	exportBook,
	detectFormat,
	getSupportedFormats
}

/** Writes an imported book as a folder (refusing a non-empty folder unless forced). */
export { writeImportedBook } from './epub/import.js'
