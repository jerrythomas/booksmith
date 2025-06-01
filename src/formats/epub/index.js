import { importEpub } from './import.js'
import { exportEpub } from './export.js'

/**
 * EPUB format handler
 *
 * This module provides functions to import EPUB files to the Book format
 * and export Book format to EPUB files.
 */
export default {
	/**
	 * Import an EPUB file and convert it to Book format
	 *
	 * @param {string} source - Path to the EPUB file
	 * @param {Object} options - Import options
	 * @returns {Promise<Object>} - A Book object
	 */
	importBook: async (source, options = {}) => {
		return importEpub(source, options)
	},

	/**
	 * Export a Book to EPUB format
	 *
	 * @param {Object} book - Book object
	 * @param {string} destination - Destination path for the EPUB file
	 * @param {Object} options - Export options
	 * @returns {Promise<string>} - Path to the output EPUB file
	 */
	exportBook: async (book, destination, options = {}) => {
		return exportEpub(book, destination, options)
	}
}
