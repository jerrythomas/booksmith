import path from 'path'
import { CONFIG_FILE } from '../constants.js'
import { makeDir, writeFile, fileExists } from '../utils/file.js'
import { loadFolder } from './loader.js'

/**
 * Serializes a content item back to Markdown, writing its other fields as front matter.
 *
 * @param {Object} content - Content item with `file` and `content`
 * @returns {string} - File text
 */
function markdownFileText(content) {
	const metadata = Object.fromEntries(
		Object.entries(content).filter(([key]) => key !== 'content' && key !== 'file')
	)
	if (Object.keys(metadata).length === 0) return content.content
	return `---\n${JSON.stringify(metadata, null, 2)}\n---\n\n${content.content}`
}

/**
 * Save a book to disk in the internal format
 *
 * @param {Object} book - Book object
 * @param {string} directory - Path to save to
 * @returns {Promise<string>} - Path to the saved book
 */
export async function saveBook(book, directory) {
	try {
		// Create the directory if it doesn't exist
		await makeDir(directory)

		// Write the metadata file
		const metadataFile = path.join(directory, CONFIG_FILE)
		await writeFile(
			metadataFile,
			JSON.stringify(
				{
					metadata: book.metadata,
					id: book.id
				},
				null,
				2
			)
		)

		// Create contents directory structure and write files
		for (const content of book.contents.filter((item) => item.content)) {
			const filePath = path.join(directory, content.file)
			await makeDir(path.dirname(filePath))
			await writeFile(filePath, markdownFileText(content))
		}

		// Write assets
		for (const asset of book.assets) {
			if (asset.content) {
				const assetPath = path.join(directory, asset.file)
				await makeDir(path.dirname(assetPath))
				await writeFile(assetPath, asset.content, 'binary')
			}
		}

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
