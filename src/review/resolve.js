/**
 * Re-anchors a book's annotations against its current pages. Read-only: an annotation whose quoted
 * text (or whole page) is gone is returned as `orphaned`, with everything it recorded, and is
 * never removed or rewritten.
 */
import { loadBook } from '../core/io.js'
import { createRenderer } from '../render/pipeline.js'
import { hastSections } from './sections.js'
import { resolveAnchor } from './anchor.js'
import { hastDiagrams, resolveSvgTarget } from './svg.js'
import { readAnnotations } from './store.js'

/**
 * Renders pages on demand, once each, into their sections.
 *
 * @param {Object} book - Loaded book
 * @returns {(content: string) => Array<Object>|null} - Sections of a page, or null if it is gone
 */
function pageSections(book) {
	const renderer = createRenderer({ target: 'site', book, mermaid: { command: null } })
	const items = new Map((book.contents ?? []).map((item) => [item.id, item]))
	const cache = new Map()
	return (content) => {
		if (!cache.has(content)) {
			const item = items.get(content)
			const hast = item && renderer.render(item).hast
			cache.set(
				content,
				item ? { item, sections: hastSections(hast), diagrams: hastDiagrams(hast) } : null
			)
		}
		return cache.get(content)
	}
}

/**
 * Where one annotation is now.
 *
 * @param {Object} annotation - Folded annotation
 * @param {{ sections: Array<Object>, diagrams: Array<Object> }|null} page - Its page, or null when
 *   the page is gone
 * @returns {Object|null} - Anchor location, or null when orphaned
 */
export function locate(annotation, page) {
	if (!page) return null
	const { target } = annotation
	return target.svg ? resolveSvgTarget(target, page.diagrams) : resolveAnchor(target, page.sections)
}

/**
 * Every annotation in the book with its current anchor.
 *
 * @param {string} folder - Book folder
 * @returns {Promise<{ book: Object, annotations: Array<Object>, warnings: Array<string> }>} -
 *   Annotations, each with `anchor` (or null) and `orphaned`, and any storage warnings
 */
export async function resolveAnnotations(folder) {
	const book = await loadBook(folder)
	const { annotations, warnings } = readAnnotations(folder)
	const page = pageSections(book)
	const resolved = annotations.map((annotation) => {
		const anchor = locate(annotation, page(annotation.target?.content))
		return { ...annotation, anchor, orphaned: anchor === null }
	})
	return { book, annotations: resolved, warnings }
}
