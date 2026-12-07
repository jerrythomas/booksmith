import AdmZip from 'adm-zip'
import path from 'path'

import { JSDOM } from 'jsdom'
import { convertOpfToMetadata } from './opf.js'
import { getInfoFromName } from '../../core/book.js'
import { writeFile, makeDir } from '../../utils/file.js'

/**
 * Extracts the EPUB file and returns the content
 *
 * @param {string} source - Path to the EPUB file
 * @returns {Object} The extracted EPUB content
 */
async function extractEpub(source) {
	try {
		const zip = new AdmZip(source)
		const entries = zip.getEntries()

		// Find the container.xml file
		const containerEntry = entries.find((entry) => entry.entryName.endsWith('container.xml'))
		if (!containerEntry) {
			throw new Error('Invalid EPUB: container.xml not found')
		}

		// Parse container.xml to find the OPF file
		const containerXml = containerEntry.getData().toString('utf8')
		const opfPathMatch = containerXml.match(/<rootfile\s+.*?full-path="([^"]+)"/i)
		if (!opfPathMatch) {
			throw new Error('Invalid EPUB: Could not find OPF path in container.xml')
		}

		const opfPath = opfPathMatch[1]
		const opfEntry = entries.find((entry) => entry.entryName === opfPath)
		if (!opfEntry) {
			throw new Error(`Invalid EPUB: OPF file not found at path ${opfPath}`)
		}

		const opfContent = opfEntry.getData().toString('utf8')
		const opfDir = path.dirname(opfPath)

		// Extract all files and their contents
		const files = entries.map((entry) => {
			return {
				path: entry.entryName,
				isDirectory: entry.isDirectory,
				content: entry.isDirectory ? null : entry.getData()
			}
		})

		return {
			opfContent,
			opfPath,
			opfDir,
			files
		}
	} catch (error) {
		throw new Error(`Failed to extract EPUB: ${error.message}`)
	}
}

/**
 * Converts HTML content to Markdown
 *
 * @param {string} html - HTML content
 * @returns {string} Markdown content
 */
function htmlToMarkdown(html) {
	try {
		// Create a DOM from the HTML content
		const dom = new JSDOM(html)
		const document = dom.window.document

		// Simple implementation - in real code use a proper HTML to Markdown converter
		// This is a placeholder - a real implementation would be more comprehensive
		const content = document.body.textContent
		return content
	} catch (error) {
		console.warn(`Failed to convert HTML to Markdown: ${error.message}`)
		return html
	}
}

/**
 * Process HTML content files into Markdown for the Book format
 *
 * @param {Array<Object>} contentFiles - Content files from the EPUB
 * @param {Array<Object>} contentItems - Content items from the OPF
 * @param {string} opfDir - Directory containing the OPF file
 * @returns {Array<Object>} Processed content items for the Book format
 */
function processContentFiles(contentFiles, contentItems, opfDir) {
	return contentItems.map((item, index) => {
		// Find the file for this content item
		const relativePath = item.href
		const absolutePath = path.join(opfDir, relativePath)

		const file = contentFiles.find((file) => file.path === absolutePath)

		if (!file) {
			console.warn(`Content file not found: ${absolutePath}`)
			return {
				file: relativePath,
				title: item.id || `Chapter ${index + 1}`,
				order: item.order || index + 1,
				type: 'md',
				content: ''
			}
		}

		// Convert HTML content to Markdown if needed
		let content = file.content.toString('utf8')
		content = htmlToMarkdown(content)

		// Extract title from HTML if not provided
		let title = item.title
		if (!title) {
			try {
				const dom = new JSDOM(file.content.toString('utf8'))
				const titleElement = dom.window.document.querySelector('title')
				title = titleElement ? titleElement.textContent : `Chapter ${index + 1}`
			} catch (error) {
				title = `Chapter ${index + 1}`
			}
		}

		return {
			file: `${String(index + 1).padStart(2, '0')}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`,
			title,
			order: item.order || index + 1,
			type: 'md',
			content
		}
	})
}

/**
 * Process asset files from the EPUB
 *
 * @param {Array<Object>} assetFiles - Asset files from the EPUB
 * @param {Array<Object>} assetItems - Asset items from the OPF
 * @param {string} opfDir - Directory containing the OPF file
 * @returns {Array<Object>} Processed assets for the Book format
 */
function processAssetFiles(assetFiles, assetItems, opfDir) {
	return assetItems.map((item) => {
		// Find the file for this asset
		const relativePath = item.href
		const absolutePath = path.join(opfDir, relativePath)

		const file = assetFiles.find((file) => file.path === absolutePath)

		if (!file) {
			console.warn(`Asset file not found: ${absolutePath}`)
			return {
				file: `assets/${item.id || path.basename(relativePath)}`,
				id: item.id || path.basename(relativePath, path.extname(relativePath)),
				type: item['media-type']
			}
		}

		const assetFilename = path.basename(relativePath)
		const { title, type } = getInfoFromName(assetFilename)

		return {
			file: `assets/${assetFilename}`,
			id: item.id || title,
			type: item['media-type'] || type,
			content: file.content
		}
	})
}

/**
 * The text of a Dublin Core element as parsed (a string, an element with attributes, or a list).
 *
 * @param {string|Object|Array|undefined} value - Parsed dc:* value
 * @returns {string|undefined} - Its text
 */
function dcText(value) {
	const first = Array.isArray(value) ? value[0] : value
	return typeof first === 'object' && first !== null ? first._ : first
}

/**
 * Import an EPUB file and convert it to Book format
 *
 * @param {string} source - Path to the EPUB file
 * @param {Object} options - Import options
 * @returns {Promise<Object>} - A Book object
 */
export async function importEpub(source, options = {}) {
	try {
		// Extract the EPUB file
		const { opfContent, opfPath, opfDir, files } = await extractEpub(source)

		// Parse the OPF content to get metadata, content, and assets
		const { metadata, content, assets } = await convertOpfToMetadata(opfContent)

		// Process content files (convert to Markdown)
		const contentFiles = files.filter(
			(file) =>
				!file.isDirectory && content.some((item) => path.join(opfDir, item.href) === file.path)
		)

		const processedContents = processContentFiles(contentFiles, content, opfDir)

		// Process asset files
		const assetFiles = files.filter(
			(file) =>
				!file.isDirectory && assets.some((item) => path.join(opfDir, item.href) === file.path)
		)

		const processedAssets = processAssetFiles(assetFiles, assets, opfDir)

		// Create the final Book object
		const book = {
			metadata: {
				title: dcText(metadata['dc:title']) || path.basename(source, '.epub'),
				author: dcText(metadata['dc:creator']) || 'Unknown',
				language: dcText(metadata['dc:language']) || 'en'
			},
			contents: processedContents,
			assets: processedAssets
		}

		// Write the book to disk if output path is provided
		if (options.output) {
			await writeBookToDisk(book, options.output)
		}

		return book
	} catch (error) {
		throw new Error(`Failed to import EPUB: ${error.message}`)
	}
}

/**
 * Write the imported book to disk
 *
 * @param {Object} book - The book object
 * @param {string} outputPath - Path to write the book to
 */
async function writeBookToDisk(book, outputPath) {
	try {
		// Create the output directory
		await makeDir(outputPath)

		// Write content files
		for (const content of book.contents) {
			const contentPath = path.join(outputPath, content.file)
			await makeDir(path.dirname(contentPath))
			await writeFile(contentPath, content.content)
		}

		// Write asset files
		if (book.assets.length > 0) {
			const assetsDir = path.join(outputPath, 'assets')
			await makeDir(assetsDir)

			for (const asset of book.assets) {
				if (asset.content) {
					const assetPath = path.join(outputPath, asset.file)
					await writeFile(assetPath, asset.content, 'binary')
				}
			}
		}

		// Write metadata file
		const metadataPath = path.join(outputPath, 'book.json')
		await writeFile(
			metadataPath,
			JSON.stringify(
				{
					metadata: book.metadata,
					contents: book.contents.map(({ content, ...rest }) => rest),
					assets: book.assets.map(({ content, ...rest }) => rest)
				},
				null,
				2
			)
		)
	} catch (error) {
		throw new Error(`Failed to write book to disk: ${error.message}`)
	}
}

// No default export needed as we're using named exports
