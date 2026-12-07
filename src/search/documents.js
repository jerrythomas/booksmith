import { toString } from 'hast-util-to-string'
import { createRenderer } from '../render/pipeline.js'
import { siteRoute } from '../render/links.js'

const HEADING = /^h[1-6]$/

/**
 * Gathers a node's text, keeping the text of inline SVG diagrams apart.
 *
 * @param {Object} node - hast node
 * @param {{ text: string[], svg: string[] }} section - Section being collected
 */
function collect(node, section) {
	if (node.type === 'text') section.text.push(node.value)
	else if (node.type === 'element' && node.tagName === 'svg') section.svg.push(toString(node))
	else node.children?.forEach((child) => collect(child, section))
}

/** Collapses whitespace runs to single spaces. */
const tidy = (parts) => parts.join(' ').replace(/\s+/g, ' ').trim()

/**
 * Id, route and title of a section: the heading's, or the page's for the lead section.
 *
 * @param {Object} item - Content item
 * @param {{ id: string, text: string }|null} heading - Section heading
 * @returns {{ id: string, route: string, section: string }} - Address
 */
function address(item, heading) {
	const anchor = heading ? `#${heading.id}` : ''
	return {
		id: `${item.id}${anchor}`,
		route: `${siteRoute(item.file)}${anchor}`,
		section: heading ? heading.text : item.title
	}
}

/**
 * Turns one collected section into a search document, or nothing for an empty lead section.
 *
 * @param {Object} item - Content item
 * @param {{ heading: Object|null, text: string[], svg: string[] }} section - Collected section
 * @returns {Array<Object>} - Zero or one document
 */
function toDocument(item, section) {
	const text = tidy(section.text)
	const svgText = tidy(section.svg)
	if (!section.heading && !text && !svgText) return []
	return [{ ...address(item, section.heading), page: item.title, text, svgText }]
}

/**
 * Splits a rendered page into heading sections.
 *
 * @param {Object} item - Content item
 * @param {Object} tree - Rendered hast root
 * @returns {Array<Object>} - Search documents in page order
 */
function pageDocuments(item, tree) {
	const sections = [{ heading: null, text: [], svg: [] }]
	for (const node of tree.children) {
		if (node.type === 'element' && HEADING.test(node.tagName)) {
			sections.push({
				heading: { id: node.properties.id, text: toString(node) },
				text: [],
				svg: []
			})
		} else {
			collect(node, sections.at(-1))
		}
	}
	return sections.flatMap((section) => toDocument(item, section))
}

/**
 * Search documents for a whole book: one per heading section, with the page, section title, route
 * (including the heading fragment), body text and inline-SVG text. Built from the rendered,
 * sanitised pages, so it matches what readers see.
 *
 * @param {Object} book - Book with contents
 * @returns {Array<Object>} - Search documents
 */
export function searchDocuments(book) {
	const renderer = createRenderer({ target: 'site', book, mermaid: { command: null } })
	return (book.contents ?? []).flatMap((item) => pageDocuments(item, renderer.render(item).hast))
}
