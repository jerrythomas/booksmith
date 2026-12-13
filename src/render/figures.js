/**
 * Numbered figures and tables, bookdown style. Pictures become figures only when given an id —
 * `![Map](map.svg){#fig:map}`, ` ```chart {#fig:sales}`, ` ```mermaid {#fig:flow caption="…"}` —
 * and tables when a `Table: Caption {#tbl:id}` line precedes them. Numbers are per chapter
 * (`Figure 3.2`): the chapter is the page's top-level entry in the book's navigation, the landing
 * page not counted (its figures are numbered on their own: `Figure 1`). They are assigned once
 * from the whole book, so a reference on one page agrees with the figure on another.
 */
import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import { toString } from 'mdast-util-to-string'
import { visit, SKIP } from 'unist-util-visit'
import { parseFenceMeta } from './chart-blocks.js'
import { imageMarker } from './images.js'

const parser = unified().use(remarkParse).use(remarkGfm)
const KINDS = { fig: 'Figure', tbl: 'Table' }
const LANDING_PAGE = /^(readme|index)\.(md|markdown)$/i
/** `Table: Caption {#tbl:id}` — a caption line for the table that follows. */
const TABLE_CAPTION = /^Table:\s*(.*?)\s*\{#(tbl:[\w:.-]+)\}\s*$/s

/** The element id for a figure id: `fig:map` → `fig-map`. */
export const figureElementId = (id) => id.replace(/:/g, '-')

const FIGURE_FENCES = new Set(['chart', 'mermaid'])

/** How each kind of Markdown node marks a figure or table id. */
const MARKS = {
	image: (node, parent, index) => imageMarker(parent.children[index + 1]?.value ?? '')?.id,
	code: (node) => (FIGURE_FENCES.has(node.lang) ? parseFenceMeta(node.meta).id : undefined),
	paragraph: (node) => toString(node).match(TABLE_CAPTION)?.[2]
}

/** The figure or table id a Markdown node marks, if any. */
const markOf = (node, parent, index) => MARKS[node.type]?.(node, parent, index)

/**
 * The figure and table ids a page marks, in document order.
 *
 * @param {string} markdown - Page body
 * @returns {string[]} - Ids (`fig:…`, `tbl:…`)
 */
function pageMarks(markdown) {
	const marks = []
	visit(parser.parse(markdown), (node, index, parent) => {
		const id = markOf(node, parent, index)
		if (id && /^(fig|tbl):/.test(id)) marks.push(id)
	})
	return marks
}

/** Whether a top-level navigation entry is the book's landing page (README or index at the root). */
const isLanding = (entry) => !entry.path?.includes('/') && LANDING_PAGE.test(entry.path ?? '')

/** The navigation to number by: the book's, or its pages in order when it has none. */
const navigation = (book) =>
	book.nav?.length
		? book.nav
		: (book.contents ?? []).map((item) => ({ path: item.file, children: [] }))

/** The pages under a navigation entry (itself first), in reading order. */
function pagesUnder(entry, byFile) {
	const own = entry.path && byFile.has(entry.path) ? [byFile.get(entry.path)] : []
	return [...own, ...(entry.children ?? []).flatMap((child) => pagesUnder(child, byFile))]
}

/** Pages in reading order, each with its chapter number (null for the landing page). */
function chapters(book) {
	const byFile = new Map((book.contents ?? []).map((item) => [item.file, item]))
	let chapter = 0
	return navigation(book).flatMap((top) => {
		const number = isLanding(top) ? null : ++chapter
		return pagesUnder(top, byFile).map((item) => ({ item, chapter: number }))
	})
}

/** Numbers one page's figures and tables, continuing its chapter's counts. */
function numberPage({ item, chapter }, counts, figures) {
	for (const id of pageMarks(item.content ?? '')) {
		const kind = id.split(':')[0]
		counts[kind] += 1
		const number = chapter === null ? `${counts[kind]}` : `${chapter}.${counts[kind]}`
		if (!figures.has(id))
			figures.set(id, { kind, label: `${KINDS[kind]} ${number}`, file: item.file })
	}
}

/**
 * Numbers every figure and table of the book.
 *
 * @param {Object} book - Book with contents (and nav)
 * @returns {Map<string, { kind: string, label: string, file: string }>} - By id: kind, label
 *   (`Figure 3.2`) and the page holding it
 */
export function indexFigures(book) {
	const figures = new Map()
	// counted per chapter: a chapter's pages continue one numbering
	const counts = new Map()
	for (const page of chapters(book)) {
		if (!counts.has(page.chapter)) counts.set(page.chapter, { fig: 0, tbl: 0 })
		numberPage(page, counts.get(page.chapter), figures)
	}
	return figures
}

const element = (tagName, properties, children = []) => ({
	type: 'element',
	tagName,
	properties,
	children
})
const text = (value) => ({ type: 'text', value })

/** The label of a figure or table, as the leading words of its caption. */
const labelSpan = (label) => element('span', { className: ['figure-label'] }, [text(label)])

/** A caption (figcaption or caption) holding the label and then the caption text. */
function captionFor(tagName, label, caption) {
	return element(tagName, {}, [labelSpan(label), ...(caption ? [text(` ${caption}`)] : [])])
}

/** Whether a paragraph holds nothing but this element (and white space). */
const onlyChild = (paragraph, node) =>
	paragraph?.tagName === 'p' &&
	paragraph.children.every(
		(child) => child === node || (child.type === 'text' && !child.value.trim())
	)

/** Gives a figure element its id and the label in its caption. */
function labelFigure(figure, { id, caption }, label) {
	figure.properties.id = figureElementId(id)
	const existing = figure.children.find((child) => child.tagName === 'figcaption')
	if (existing) existing.children.unshift(labelSpan(label), text(' '))
	else figure.children.push(captionFor('figcaption', label, caption))
}

/**
 * Turns a marked picture into its figure: a figure element is labelled in place; an image or
 * inline SVG standing alone in a paragraph replaces that paragraph.
 */
function placeFigure(node, parent, label) {
	const mark = node.data.figure
	delete node.data.figure
	if (node.tagName === 'figure') return labelFigure(node, mark, label)
	// a picture in running text cannot hold a figure; it stays as it is
	if (!onlyChild(parent, node)) return undefined
	parent.tagName = 'figure'
	parent.properties = { id: figureElementId(mark.id) }
	parent.children = [node, captionFor('figcaption', label, mark.caption)]
	return SKIP
}

/** A `Table: … {#tbl:id}` paragraph's caption and id, when the next element is a table. */
function tableCaption(parent, index) {
	const node = parent.children[index]
	const match = node.tagName === 'p' ? toString(node).match(TABLE_CAPTION) : null
	const next = parent.children.slice(index + 1).find((child) => child.type === 'element')
	return match && next?.tagName === 'table'
		? { caption: match[1], id: match[2], table: next }
		: null
}

/**
 * Rehype plugin (after images, charts and diagrams): numbers and captions marked figures and
 * tables, using the book-wide numbering.
 *
 * @param {{ figures: Map<string, Object> }} options - Result of indexFigures
 * @returns {Function} - Transformer
 */
export function rehypeFigures({ figures }) {
	const label = (id, kind) => figures.get(id)?.label ?? `${KINDS[kind]} ?`
	return (tree) => {
		visit(tree, 'element', (node, index, parent) => {
			if (node.data?.figure) return placeFigure(node, parent, label(node.data.figure.id, 'fig'))
			const table = parent ? tableCaption(parent, index) : null
			if (!table) return undefined
			table.table.properties.id = figureElementId(table.id)
			table.table.children.unshift(captionFor('caption', label(table.id, 'tbl'), table.caption))
			parent.children.splice(index, 1)
			return [SKIP, index]
		})
	}
}
