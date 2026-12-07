import MiniSearch from 'minisearch'
import { searchDocuments } from './documents.js'
import { INDEX_OPTIONS } from './query.js'

export { INDEX_OPTIONS, loadSearchIndex, search, snippet } from './query.js'

/**
 * Builds the serialised search index for a book (one entry per heading section).
 *
 * @param {Object} book - Book with contents
 * @returns {string} - JSON for loadSearchIndex
 */
export function buildSearchIndex(book) {
	const index = new MiniSearch(INDEX_OPTIONS)
	index.addAll(searchDocuments(book))
	return JSON.stringify(index)
}
