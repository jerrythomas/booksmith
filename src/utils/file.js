import fs from 'fs/promises'
import path from 'path'

/**
 * Create a directory and any necessary parent directories
 *
 * @param {string} dirPath - Path of the directory to create
 * @returns {Promise<void>}
 */
export async function makeDir(dirPath) {
	try {
		await fs.mkdir(dirPath, { recursive: true })
	} catch (error) {
		if (error.code !== 'EEXIST') {
			throw new Error(`Failed to create directory: ${dirPath}. ${error.message}`)
		}
	}
}

/**
 * Write content to a file, creating parent directories if needed
 *
 * @param {string} filePath - Path of the file to write
 * @param {string|Buffer} content - Content to write to the file
 * @param {string} [encoding='utf8'] - Encoding for the file
 * @returns {Promise<void>}
 */
export async function writeFile(filePath, content, encoding = 'utf8') {
	try {
		await makeDir(path.dirname(filePath))
		await fs.writeFile(filePath, content, encoding)
	} catch (error) {
		throw new Error(`Failed to write file: ${filePath}. ${error.message}`)
	}
}

/**
 * Read a file's content
 *
 * @param {string} filePath - Path of the file to read
 * @param {string} [encoding='utf8'] - Encoding for the file
 * @returns {Promise<string|Buffer>} - The file's content
 */
export async function readFile(filePath, encoding = 'utf8') {
	try {
		return await fs.readFile(filePath, encoding)
	} catch (error) {
		throw new Error(`Failed to read file: ${filePath}. ${error.message}`)
	}
}

/**
 * Check if a file exists
 *
 * @param {string} filePath - Path of the file to check
 * @returns {Promise<boolean>} - Whether the file exists
 */
export async function fileExists(filePath) {
	try {
		await fs.access(filePath)
		return true
	} catch {
		return false
	}
}

/**
 * List all files in a directory
 *
 * @param {string} dirPath - Path of the directory to list
 * @param {Object} options - Options for listing files
 * @param {boolean} [options.recursive=false] - Whether to list files recursively
 * @returns {Promise<Array<string>>} - List of file paths
 */
export async function listFiles(dirPath, options = {}) {
	try {
		const entries = await fs.readdir(dirPath, { withFileTypes: true })
		let files = []

		for (const entry of entries) {
			const fullPath = path.join(dirPath, entry.name)

			if (entry.isDirectory() && options.recursive) {
				const subFiles = await listFiles(fullPath, options)
				files = [...files, ...subFiles]
			} else if (entry.isFile()) {
				files.push(fullPath)
			}
		}

		return files
	} catch (error) {
		throw new Error(`Failed to list files in directory: ${dirPath}. ${error.message}`)
	}
}

export default {
	makeDir,
	writeFile,
	readFile,
	fileExists,
	listFiles
}
