import { exportSite } from './export.js'

/**
 * Static reading site format (export only).
 */
export default {
	exportBook: (book, destination, options = {}) => exportSite(book, destination, options)
}
