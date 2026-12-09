/**
 * Diagram targets: an annotation on an inline SVG element (found again by its id, else by its
 * text), or on a whole SVG image (found by its source). Pages are scanned the same way from the
 * rendered hast (Node) and the article DOM (browser), so diagram indexes agree.
 */
import { toString } from 'hast-util-to-string'

const HEADING = /^h[1-6]$/i
const SVG_IMAGE = /\.svg$/i

const tidy = (text) => text.replace(/\s+/g, ' ').trim() || null

/** Whether a hast node inside an SVG is something a reader can point at: an id, or a label. */
const pointable = (node) => Boolean(node.properties.id) || node.tagName === 'text'

/** Elements a reader can point at inside an inline SVG, in document order. */
function hastElements(svg) {
	const elements = []
	const walk = (node) => {
		if (node.type !== 'element') return
		if (node !== svg && pointable(node)) {
			elements.push({ id: node.properties.id ?? null, text: tidy(toString(node)) })
		}
		node.children.forEach(walk)
	}
	walk(svg)
	return elements
}

const isSvgImage = (tag, src) => tag === 'img' && SVG_IMAGE.test(src ?? '')

/** A hast node as a diagram, or null when it is not one. */
function hastDiagram(node, heading) {
	const { tagName, properties } = node
	if (tagName === 'svg') {
		return {
			heading,
			label: properties.ariaLabel ?? null,
			source: null,
			elements: hastElements(node)
		}
	}
	if (isSvgImage(tagName, properties.src)) {
		return { heading, label: properties.alt ?? null, source: properties.src, elements: [] }
	}
	return null
}

/** Diagrams inside one hast node, in document order. */
function hastNodeDiagrams(node, heading, out) {
	if (node.type !== 'element') return
	const diagram = hastDiagram(node, heading)
	if (diagram) out.push(diagram)
	else node.children.forEach((child) => hastNodeDiagrams(child, heading, out))
}

/**
 * The diagrams on a rendered page.
 *
 * @param {Object} root - hast root from the render pipeline
 * @returns {Array<{ heading: string|null, label: string|null, source: string|null, elements: Array<Object> }>}
 *   Diagrams in page order
 */
export function hastDiagrams(root) {
	const out = []
	let heading = null
	for (const node of root.children) {
		if (node.type === 'element' && HEADING.test(node.tagName)) heading = node.properties.id ?? null
		else hastNodeDiagrams(node, heading, out)
	}
	return out
}

const ELEMENT_NODE = 1

/** The DOM counterpart of hastElements, keeping each element's node. */
function domElements(svg) {
	return [...svg.querySelectorAll('*')]
		.filter((element) => element.id || element.localName === 'text')
		.map((node) => ({ node, id: node.id || null, text: tidy(node.textContent) }))
}

/** A DOM element as a diagram (keeping its node), or null when it is not one. */
function domDiagram(node, heading) {
	if (node.localName === 'svg') {
		const label = node.getAttribute('aria-label')
		return { node, heading, label, source: null, elements: domElements(node) }
	}
	if (isSvgImage(node.localName, node.getAttribute('src'))) {
		const source = node.getAttribute('src')
		return { node, heading, label: node.getAttribute('alt'), source, elements: [] }
	}
	return null
}

/** Diagrams inside one DOM node, in document order. */
function domNodeDiagrams(node, heading, out) {
	if (node.nodeType !== ELEMENT_NODE) return
	const diagram = domDiagram(node, heading)
	if (diagram) out.push(diagram)
	else node.childNodes.forEach((child) => domNodeDiagrams(child, heading, out))
}

/**
 * The diagrams on the page in the browser with their DOM nodes, in the same order as hastDiagrams.
 *
 * @param {Element} article - Element holding the rendered page
 * @returns {Array<Object>} - Diagrams with `node`, and elements with `node`
 */
export function domDiagramNodes(article) {
	const out = []
	let heading = null
	for (const node of article.childNodes) {
		if (node.nodeType === ELEMENT_NODE && HEADING.test(node.localName)) heading = node.id || null
		else domNodeDiagrams(node, heading, out)
	}
	return out
}

/**
 * The diagrams on the page in the browser, with the same indexes as hastDiagrams.
 *
 * @param {Element} article - Element holding the rendered page
 * @returns {Array<Object>} - Diagrams in page order
 */
export function domDiagrams(article) {
	return domDiagramNodes(article).map(({ heading, label, source, elements }) => ({
		heading,
		label,
		source,
		elements: elements.map(({ id, text }) => ({ id, text }))
	}))
}

/** Diagrams the target can be on: same source or label, own section first; else its section. */
function candidates(target, diagrams) {
	const { svg } = target
	const indexed = diagrams.map((diagram, index) => ({ ...diagram, index }))
	const same = (diagram) =>
		svg.source ? diagram.source === svg.source : diagram.label === svg.label
	const matching = indexed.filter(same)
	const pool = matching.length ? matching : indexed.filter((d) => d.heading === target.heading)
	return [
		...pool.filter((d) => d.heading === target.heading),
		...pool.filter((d) => d.heading !== target.heading)
	]
}

const located = (diagram, element, method) => ({
	heading: diagram.heading,
	svg: { index: diagram.index, elementId: element?.id ?? null, text: element?.text ?? null },
	method
})

/** The first element in the candidate diagrams whose `field` equals `value`, located. */
function byElement(pool, method, value, field) {
	if (!value) return null
	for (const diagram of pool) {
		const element = diagram.elements.find((candidate) => candidate[field] === value)
		if (element) return located(diagram, element, method)
	}
	return null
}

/**
 * Where a diagram target is now, or null when its element or diagram is gone (orphaned).
 *
 * @param {{ heading: string|null, svg: Object }} target - Stored target with `svg`
 *   `{ label, source?, elementId, text }`
 * @param {Array<Object>} diagrams - The page's diagrams (hastDiagrams or domDiagrams)
 * @returns {{ heading: string|null, svg: Object, method: string }|null} - Location
 */
export function resolveSvgTarget(target, diagrams) {
	const pool = candidates(target, diagrams)
	const { elementId, text } = target.svg
	if (!elementId && !text) return pool[0] ? located(pool[0], null, 'svg') : null
	return byElement(pool, 'svg-id', elementId, 'id') ?? byElement(pool, 'svg-text', text, 'text')
}
