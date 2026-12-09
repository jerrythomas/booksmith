/**
 * Browser side of anchoring: selections to section offsets, offsets back to ranges, and diagram
 * elements to and from targets. Offsets use the same section text as sections.js, so they agree
 * with what the server stores and resolves.
 */
import { textNodeIndex } from './sections.js'
import { domDiagramNodes } from './svg.js'

const ELEMENT_NODE = 1

/** A collapsed range at a boundary point, for comparing positions. */
function pointRange(node, offset) {
	const range = node.ownerDocument.createRange()
	range.setStart(node, offset)
	return range
}

/** Offset of a range boundary within its section, given the article's text nodes. */
function boundaryOffset(index, node, offset, isEnd) {
	const own = index.find((entry) => entry.node === node)
	if (own) return { heading: own.heading, offset: own.start + offset }
	// an element boundary: the first text after it (start), or the last text before it (end)
	const point = pointRange(node, offset)
	if (!isEnd) {
		const next = index.find((entry) => point.comparePoint(entry.node, 0) >= 0)
		return next && { heading: next.heading, offset: next.start }
	}
	const previous = index.findLast((entry) => point.comparePoint(entry.node, entry.node.length) <= 0)
	return previous && { heading: previous.heading, offset: previous.start + previous.node.length }
}

/** Whether two boundaries are in the same section, in order. */
const oneSection = (start, end) =>
	Boolean(start && end) && start.heading === end.heading && end.offset > start.offset

/**
 * The section and offsets of a selection in the article, or null when it is empty, outside the
 * article, or spans sections.
 *
 * @param {Element} article - Element holding the rendered page
 * @param {Range} range - Selected range
 * @returns {{ heading: string|null, start: number, end: number }|null} - Offsets
 */
export function selectionOffsets(article, range) {
	if (range.collapsed || !article.contains(range.commonAncestorContainer)) return null
	const index = textNodeIndex(article)
	const start = boundaryOffset(index, range.startContainer, range.startOffset, false)
	const end = boundaryOffset(index, range.endContainer, range.endOffset, true)
	return oneSection(start, end)
		? { heading: start.heading, start: start.offset, end: end.offset }
		: null
}

/**
 * A DOM range over section offsets.
 *
 * @param {Element} article - Element holding the rendered page
 * @param {{ heading: string|null, start: number, end: number }} anchor - Resolved anchor
 * @returns {Range|null} - Range, or null when the offsets are outside the section
 */
export function rangeFor(article, { heading, start, end }) {
	const nodes = textNodeIndex(article).filter((entry) => entry.heading === heading)
	const first = nodes.find((entry) => start < entry.start + entry.node.length)
	const last = nodes.find((entry) => end <= entry.start + entry.node.length)
	if (!first || !last) return null
	const range = article.ownerDocument.createRange()
	range.setStart(first.node, start - first.start)
	range.setEnd(last.node, end - last.start)
	return range
}

/** The node of the diagram element whose `field` equals `value`, if any. */
function elementNode(diagram, [field, value]) {
	const element = diagram.elements.find((entry) => entry[field] === value)
	return element ? element.node : null
}

/**
 * The page element a resolved diagram anchor points at: the element, or the whole diagram.
 *
 * @param {Element} article - Element holding the rendered page
 * @param {{ index: number, elementId: string|null, text: string|null }} svg - Anchor's `svg`
 * @returns {Element|null} - Element
 */
export function svgElementFor(article, { index, elementId, text }) {
	const diagram = domDiagramNodes(article)[index]
	if (!diagram) return null
	if (!elementId && !text) return diagram.node
	return elementNode(diagram, elementId ? ['id', elementId] : ['text', text])
}

/** The pointable element (one with an id, or a text label) holding a clicked node, if any. */
function pointableHolding(diagram, clicked) {
	for (let node = clicked; node && node !== diagram.node; node = node.parentNode) {
		const element = diagram.elements.find((entry) => entry.node === node)
		if (element) return element
	}
	return null
}

/**
 * A diagram target for a clicked element: the element (by id, else its text) inside an inline SVG,
 * or the whole of an SVG image. Null when the click is not on something a reader can point at.
 *
 * @param {Element} article - Element holding the rendered page
 * @param {Element} clicked - Clicked element
 * @returns {{ heading: string|null, svg: Object }|null} - Target fields
 */
export function svgTargetFor(article, clicked) {
	const diagram = domDiagramNodes(article).find(
		(entry) =>
			entry.node === clicked || (clicked.nodeType === ELEMENT_NODE && entry.node.contains(clicked))
	)
	if (!diagram) return null
	const { heading, label, source } = diagram
	if (source) return { heading, svg: { label, source, elementId: null, text: null } }
	const element = pointableHolding(diagram, clicked)
	return (
		element && { heading, svg: { label, source: null, elementId: element.id, text: element.text } }
	)
}
