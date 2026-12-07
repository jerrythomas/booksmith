import fs from 'fs/promises'
import path, { dirname } from 'path'

import { EXCLUDED_FILE_TYPES, EXCLUDED_FILES } from './constants.js'
/**
 * Creates a folder if it doesn't exist.
 * @param {string} folderPath - The path of the folder to create.
 * @returns {Promise<void>}
 */
export async function createFolder(folderPath) {
	try {
		await fs.mkdir(folderPath, { recursive: true })
	} catch (error) {
		return `Error creating folder ${folderPath}: ${error.message}`
	}
	return null
}

/**
 * Creates a file with the given content if it doesn't exist.
 * @param {string} filePath - The path of the file to create.
 * @param {string} content - The content to write to the file.
 * @returns {Promise<void>}
 */
export async function createFile(filePath, content) {
	let result = await createFolder(dirname(filePath))
	try {
		if (!result) await fs.writeFile(filePath, content, { flag: 'wx' })
	} catch (error) {
		result = `Error creating file ${filePath}: ${error.message}`
	}
	return result
}

/**
 * Converts a date to the ISO 8601 format 'CCYY-MM-DDThh:mm:ssZ' without milliseconds.
 *
 * @param {Date|string|number} date - The date to convert. Can be a Date object, a date string, or a timestamp.
 * @returns {string} - The date in ISO 8601 format without milliseconds.
 */
export function toEpubDateFormat(date) {
	try {
		const dateObj = new Date(date)
		const isoString = dateObj.toISOString()
		return `${isoString.slice(0, 19)}Z`
	} catch (error) {
		throw `Error converting date to EPUB format: ${error.message}`
	}
}

const LANDING_PAGE = /^(readme|index)\.(md|markdown)$/i
const NUMERIC_PREFIX = /^(\d+)-/
const NATURAL = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })

/**
 * Sort key of one path segment.
 *
 * @param {string} segment - Path segment
 * @param {boolean} isFile - Whether this is the last (file) segment
 * @returns {{ landing: boolean, prefix: number, name: string }} - Sort key
 */
function segmentKey(segment, isFile) {
	const stem = isFile ? segment.replace(/\.[^.]+$/, '') : segment
	const match = stem.match(NUMERIC_PREFIX)
	return {
		landing: isFile && LANDING_PAGE.test(segment),
		prefix: match ? Number(match[1]) : Number.MAX_SAFE_INTEGER,
		name: match ? stem.slice(match[0].length) : stem
	}
}

/**
 * Compares two segment keys: landing page first, then numeric prefix, then natural name.
 *
 * @param {Object} a - Segment key
 * @param {Object} b - Segment key
 * @returns {number} - Sort order
 */
function compareKeys(a, b) {
	if (a.landing !== b.landing) return a.landing ? -1 : 1
	return a.prefix - b.prefix || NATURAL.compare(a.name, b.name)
}

/**
 * Orders book files the way they are read: folder by folder, with each folder's landing page
 * (README.md / index.md) first, then entries by numeric prefix, then by natural name order.
 * A file comes before the folder that shares its name (`03-chapters.md`, `03-chapters/…`).
 *
 * @param {{ file: string }} a - Item with a `/`-separated relative path
 * @param {{ file: string }} b - Item with a `/`-separated relative path
 * @returns {number} - Sort order
 */
export function compareReadingOrder(a, b) {
	const left = a.file.split('/')
	const right = b.file.split('/')
	const depth = Math.min(left.length, right.length)

	for (let i = 0; i < depth; i++) {
		const order = compareKeys(
			segmentKey(left[i], i === left.length - 1),
			segmentKey(right[i], i === right.length - 1)
		)
		if (order !== 0) return order
	}
	return left.length - right.length || a.file.localeCompare(b.file)
}

/**
 * Function that identifies if a file should be excluded from the book.
 * @param {FileItem} item - An object representing a file.
 * @returns {boolean} - True if the file should be excluded, false otherwise.
 */
export function excludeFile(item) {
	if (EXCLUDED_FILE_TYPES.includes(item.type)) return true
	const parts = item.file.split(path.sep)

	return EXCLUDED_FILES.some((pattern) => parts.some((part) => pattern.test(part)))
}

/**
 * Function to cast an item as an array if it is not already.
 * @param {any} item - The item to cast as an array.
 * @returns {Array<any>} - The item as an array.
 */
export function asArray(item) {
	if (item === null || item === undefined) return []
	return Array.isArray(item) ? item : [item]
}

const XML_ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }

/**
 * Escapes a value for use in XML text or a double-quoted XML attribute.
 *
 * @param {unknown} value - Value to escape (converted to a string)
 * @returns {string} - Escaped string
 */
export function escapeXml(value) {
	return String(value).replace(/[&<>"']/g, (char) => XML_ENTITIES[char])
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
