/**
 * Section text for anchoring: a page split at its top-level headings, each section holding the
 * concatenated text after its heading (heading text and inline SVG left out). Offsets into this
 * text are annotation positions, so Node (rendered hast) and the browser (article DOM, the same
 * HTML) must produce identical strings; both walkers follow the same rules.
 */

const HEADING = /^h[1-6]$/i

/**
 * Sections from a rendered hast tree.
 *
 * @param {Object} root - hast root from the render pipeline
 * @returns {Array<{ heading: string|null, text: string }>} - Sections in page order
 */
export function hastSections(root) {
	const sections = [{ heading: null, text: '' }]
	const collect = (node) => {
		if (node.type === 'text') sections.at(-1).text += node.value
		else if (node.type === 'element' && node.tagName !== 'svg') node.children.forEach(collect)
		else if (node.type === 'root') node.children.forEach(collect)
	}
	for (const node of root.children) {
		if (node.type === 'element' && HEADING.test(node.tagName)) {
			sections.push({ heading: node.properties.id ?? null, text: '' })
		} else {
			collect(node)
		}
	}
	return sections
}

const TEXT_NODE = 3
const ELEMENT_NODE = 1

/** Calls `visit(textNode)` for every text node under `node` that counts as section text. */
function eachText(node, visit) {
	if (node.nodeType === TEXT_NODE) visit(node)
	else if (node.nodeType === ELEMENT_NODE && node.localName !== 'svg') {
		node.childNodes.forEach((child) => eachText(child, visit))
	}
}

/** Top-level heading elements of the article. */
const isHeading = (node) => node.nodeType === ELEMENT_NODE && HEADING.test(node.localName)

/**
 * Sections from the article element in the browser (or jsdom).
 *
 * @param {Element} article - Element holding the rendered page
 * @returns {Array<{ heading: string|null, text: string }>} - Sections in page order
 */
export function domSections(article) {
	const sections = [{ heading: null, text: '' }]
	for (const node of article.childNodes) {
		if (isHeading(node)) sections.push({ heading: node.id || null, text: '' })
		else eachText(node, (text) => (sections.at(-1).text += text.data))
	}
	return sections
}

/**
 * Every section-text node of the article with its section and offset, in document order.
 *
 * @param {Element} article - Element holding the rendered page
 * @returns {Array<{ node: Text, heading: string|null, start: number }>} - Text nodes
 */
export function textNodeIndex(article) {
	const nodes = []
	let heading = null
	let offset = 0
	for (const node of article.childNodes) {
		if (isHeading(node)) {
			heading = node.id || null
			offset = 0
		} else {
			eachText(node, (text) => {
				nodes.push({ node: text, heading, start: offset })
				offset += text.data.length
			})
		}
	}
	return nodes
}

/**
 * The text nodes of one section with their offsets, for turning anchor positions into DOM
 * ranges in the browser.
 *
 * @param {Element} article - Element holding the rendered page
 * @param {string|null} heading - Section heading id, null for the lead section
 * @returns {Array<{ node: Text, heading: string|null, start: number }>} - Text nodes in order
 */
export function sectionTextNodes(article, heading) {
	return textNodeIndex(article).filter((entry) => entry.heading === heading)
}
