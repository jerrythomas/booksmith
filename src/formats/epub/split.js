/**
 * Splitting the book's pages along its table of contents. Each page is parsed once as XHTML (so
 * self-closing anchors like <a id="p5"/> keep their meaning) and cut with DOM ranges: an entry
 * gets the content from the block holding its anchor to the next anchor in reading order.
 * Slices are cloned by document position (computed once per page) rather than with DOM Ranges,
 * whose containment checks walk the tree and made long pages quadratic.
 * Content before the first anchor, and pages the TOC never mentions, go to the entry before
 * them, so no text is lost or duplicated.
 */
import { JSDOM, VirtualConsole } from 'jsdom'

const BLOCKS = new Set([
	'p',
	'div',
	'section',
	'article',
	'aside',
	'header',
	'footer',
	'main',
	'nav',
	'blockquote',
	'pre',
	'table',
	'figure',
	'ul',
	'ol',
	'dl',
	'hr',
	'h1',
	'h2',
	'h3',
	'h4',
	'h5',
	'h6'
])

/**
 * Parses a page as XHTML, falling back to HTML for markup that is not well-formed XML.
 *
 * @param {string} text - Page source
 * @returns {Document} - Document (with a body)
 */
export function parsePage(text) {
	// a console that forwards nothing: jsdom would print a stack trace for every stylesheet it
	// cannot parse, and the import never reads the book's styles
	const virtualConsole = new VirtualConsole()
	try {
		const document = new JSDOM(text, { contentType: 'application/xhtml+xml', virtualConsole })
			.window.document
		if (document.body) return document
	} catch {
		// not well-formed XML: read it as HTML instead
	}
	return new JSDOM(text, { virtualConsole }).window.document
}

/** The block an anchor's section starts at: the anchor if it is a block, else its enclosing one. */
function blockStart(element, body) {
	let node = element
	while (node.parentNode && node.parentNode !== body && !BLOCKS.has(node.localName))
		node = node.parentNode
	return node
}

/**
 * Each node's place in document order (`first`) and that of its last descendant (`last`).
 *
 * @param {Element} body - The page body
 * @returns {{ first: Map<Node, number>, last: Map<Node, number> }} - Positions
 */
function documentOrder(body) {
	const first = new Map()
	const last = new Map()
	let at = 0
	const walk = (node) => {
		first.set(node, at++)
		for (const child of node.childNodes) walk(child)
		last.set(node, at - 1)
	}
	walk(body)
	return { first, last }
}

/** Where each planned entry starts in a page: its anchor's block, or the page start. */
function startsIn({ document, order }, entries) {
	const { body } = document
	const nodeOf = ({ fragment }) => {
		const anchor = fragment ? document.getElementById(fragment) : null
		// an anchor on <body> itself (as Calibre writes) is the page start, like no fragment
		return anchor && anchor !== body && body.contains(anchor) ? blockStart(anchor, body) : null
	}
	const position = (node) => (node ? order.first.get(node) : 0)
	return entries
		.map((entry) => ({ ...entry, node: nodeOf(entry) }))
		.sort((a, b) => position(a.node) - position(b.node) || a.index - b.index)
}

/** Whether a node lies wholly ('all'), partly ('part') or not at all ('none') in [from, to). */
function overlap({ first, last }, node, from, to) {
	if (last.get(node) < from || first.get(node) >= to) return 'none'
	return first.get(node) >= from && last.get(node) < to ? 'all' : 'part'
}

/** Copies the children of `node` that fall in [from, to) into `into`, shells for partial ones. */
function copyBetween(node, into, order, [from, to]) {
	for (const child of node.childNodes) {
		const part = overlap(order, child, from, to)
		if (part === 'all') into.append(child.cloneNode(true))
		else if (part === 'part')
			into.append(copyBetween(child, child.cloneNode(false), order, [from, to]))
	}
	return into
}

/**
 * The content between two boundaries of a page, as a Range would clone it. A boundary is a block
 * (cut before it), null (the page start) or, for the end only, undefined (the page end).
 */
function slice({ document, order }, start, end) {
	const from = start ? order.first.get(start) : 1
	const to = end ? order.first.get(end) : end === null ? 1 : Infinity
	return copyBetween(document.body, document.createDocumentFragment(), order, [from, to])
}

/**
 * Adds a slice to a segment inside a wrapper naming its source page and that page's body id (for
 * resolving links, including Calibre's links to a page's <body id>).
 */
function append(segment, fragment, { source, bodyId }) {
	if (!fragment.childNodes.length) return
	const wrapper = segment.ownerDocument.createElement('div')
	wrapper.setAttribute('data-epub-source', source)
	if (bodyId) wrapper.setAttribute('data-epub-body-id', bodyId)
	for (const node of fragment.childNodes)
		wrapper.append(segment.ownerDocument.importNode(node, true))
	segment.append(wrapper)
}

/** Pages to read: the spine, then any page the plan points at that the spine leaves out. */
function pageOrder(opf, plan) {
	const pages = [...opf.spine]
	for (const { href } of plan) if (!pages.includes(href)) pages.push(href)
	return pages
}

/**
 * Splits one page among its entries; returns the entry that received its last part.
 *
 * @param {Object} state - Segments, the pending holder and the current entry
 * @param {{ document: Document, order: Object }} page - The page and its document order
 * @param {Array<Object>} starts - The page's entries in document order (from startsIn)
 * @param {{ source: string, bodyId: string }} labels - The page's archive path and body id
 * @returns {number|null} - The current entry after this page
 */
function splitPage({ segments, pending, current }, page, starts, labels) {
	// before the first anchor (all of the page when the TOC never mentions it)
	const before = slice(page, null, starts.length ? starts[0].node : undefined)
	append(current === null ? pending : segments[current], before, labels)
	starts.forEach((start, i) => {
		const end = i + 1 < starts.length ? starts[i + 1].node : undefined
		append(segments[start.index], slice(page, start.node, end), labels)
	})
	return starts.length ? starts.at(-1).index : current
}

/**
 * Splits the book's pages into one segment per planned entry.
 *
 * @param {{ pkg: Object, opf: Object, plan: Array<Object> }} input - Package, parsed OPF and the
 *   planned entries (from planOutput)
 * @returns {Element[]} - One element per planned entry, holding its content in wrappers whose
 *   `data-epub-source` names the page each part came from
 */
export function splitContent({ pkg, opf, plan }) {
	const holder = new JSDOM('<!doctype html><body></body>').window.document
	const state = {
		segments: plan.map(() => holder.createElement('div')),
		pending: holder.createElement('div'),
		current: null
	}
	const indexed = plan.map((entry, index) => ({ ...entry, index }))
	for (const href of pageOrder(opf, plan)) {
		const source = pkg.files.get(href)
		if (!source) continue
		const document = parsePage(source.toString('utf8'))
		const page = { document, order: documentOrder(document.body) }
		const starts = startsIn(
			page,
			indexed.filter((entry) => entry.href === href)
		)
		state.current = splitPage(state, page, starts, { source: href, bodyId: document.body.id })
	}
	if (state.segments.length) state.segments[0].prepend(...state.pending.childNodes)
	return state.segments
}
