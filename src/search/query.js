import MiniSearch from 'minisearch'

/**
 * MiniSearch configuration shared by the build (indexing) and the browser (loading and querying),
 * so the two can never disagree.
 */
export const INDEX_OPTIONS = {
	fields: ['page', 'section', 'text', 'svgText'],
	storeFields: ['route', 'page', 'section', 'text'],
	searchOptions: { boost: { section: 3, page: 2 }, fuzzy: 0.2, prefix: true, combineWith: 'AND' }
}

const SNIPPET_LENGTH = 150

/**
 * Position of the earliest matched term in a text, or 0 when none occurs.
 *
 * @param {string} text - Section text
 * @param {string[]} terms - Matched terms
 * @returns {number} - Character index
 */
function firstMatch(text, terms) {
	const lower = text.toLowerCase()
	const positions = terms.map((term) => lower.indexOf(term.toLowerCase())).filter((at) => at >= 0)
	return positions.length > 0 ? Math.min(...positions) : 0
}

/**
 * A short excerpt of a section around the first matched term.
 *
 * @param {string} text - Section text
 * @param {string[]} terms - Matched terms
 * @returns {string} - Excerpt of at most SNIPPET_LENGTH characters plus ellipses
 */
export function snippet(text = '', terms = []) {
	const start = Math.max(0, firstMatch(text, terms) - SNIPPET_LENGTH / 3)
	const excerpt = text.slice(start, start + SNIPPET_LENGTH).trim()
	return `${start > 0 ? '…' : ''}${excerpt}${start + SNIPPET_LENGTH < text.length ? '…' : ''}`
}

/**
 * Loads a serialised index.
 *
 * @param {string} json - Output of buildSearchIndex
 * @returns {MiniSearch} - Index
 */
export function loadSearchIndex(json) {
	return MiniSearch.loadJSON(json, INDEX_OPTIONS)
}

/**
 * Searches the index and returns ranked hits ready to display.
 *
 * @param {MiniSearch} index - Loaded index
 * @param {string} query - Reader's query
 * @param {number} [limit] - Maximum hits
 * @returns {Array<{ id: string, route: string, page: string, section: string, snippet: string }>}
 */
export function search(index, query, limit = 10) {
	return index
		.search(query)
		.slice(0, limit)
		.map((hit) => ({
			id: hit.id,
			route: hit.route,
			page: hit.page,
			section: hit.section,
			snippet: snippet(hit.text, hit.terms)
		}))
}
