import { v4 as uuid } from '@lukeed/uuid/secure'
import JSZip from 'jszip'
import fs from 'fs'
import path from 'path'
import { getOPF } from './opf.js'
import { generateTOC } from './toc.js'
import { EPUB_FILES } from '../../constants.js'

/**
 * Writes an EPUB file to disk.
 *
 * @param {Object} book - The book object.
 * @param {string} source - The source directory.
 * @param {string} target - The target directory.
 * @param {Object} options - Export options.
 * @returns {Promise<string>} - Path to the written EPUB file.
 */
async function writeEpub(book, source, target, options = {}) {
	const zip = new JSZip()

	// Create target directory if it doesn't exist
	fs.mkdirSync(target, { recursive: true })

	// Add standard EPUB files
	EPUB_FILES.forEach((item) => {
		zip.file(item.name, item.content)
	})

	// Add OPF and TOC
	zip.file('content.opf', book.opf)
	zip.file('toc.xhtml', book.toc)

	// Add content files
	book.contents.forEach(({ file, content }) => {
		if (!content) content = fs.readFileSync(path.join(source, file))
		zip.file(file, content)
	})

	// Add asset files
	book.assets.forEach((asset) => {
		if (asset.content) {
			zip.file(asset.file, asset.content)
		} else {
			zip.file(asset.file, fs.readFileSync(path.join(source, asset.file)))
		}
	})

	// Generate the filename
	const filename = path.join(target, `${book.name || 'book'}.epub`)

	// Generate the EPUB file
	const content = await zip.generateAsync({ type: 'nodebuffer' })
	fs.writeFileSync(filename, content)

	return filename
}

/**
 * Export a Book to EPUB format
 *
 * @param {Object} book - Book object
 * @param {string} destination - Destination path for the EPUB file
 * @param {Object} options - Export options
 * @returns {Promise<string>} - Path to the output EPUB file
 */
export async function exportEpub(book, destination, options = {}) {
	// Clone the book to avoid mutation
	const bookCopy = JSON.parse(JSON.stringify(book))

	// Add required properties
	bookCopy.id = book.id || uuid()

	// Ensure we have required metadata
	bookCopy.metadata = bookCopy.metadata || {}
	bookCopy.metadata.language = bookCopy.metadata.language || 'en'
	bookCopy.assets = bookCopy.assets || []

	// Generate TOC
	const tocOptions = options.toc || {}
	const toc = generateTOC(bookCopy.contents, tocOptions)

	// Generate OPF
	const opf = getOPF(bookCopy)

	// Prepare data for EPUB generation
	const data = {
		toc,
		opf,
		name: bookCopy.metadata.title || 'book',
		contents: bookCopy.contents,
		assets: bookCopy.assets
	}

	// Default source directory
	const source = options.source || process.cwd()

	// Write the EPUB file
	return writeEpub(data, source, destination, options)
}

// No default export needed as we're using named exports
