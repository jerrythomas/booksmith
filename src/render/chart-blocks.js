/**
 * Fenced ` ```chart ` blocks: a JSON chart spec (Rokkit `PlotSpec` fields plus `caption`, `width`,
 * `height` and `data`) drawn at build time as a static SVG figure (charts.js). `data` is a list of
 * rows or a CSV / JSON file of the book, checked like an image. A chart that cannot be drawn
 * becomes its caption and data table, with a warning; the build goes on.
 */
import fs from 'fs'
import { toString } from 'hast-util-to-string'
import { visit, SKIP } from 'unist-util-visit'
import { renderChart } from './charts.js'
import { isRelative, targetFile } from './links.js'
import { resolveInside } from '../utils/paths.js'
import { isEmaki } from './emaki.js'

/** Fences whose meta (`{#fig:id caption="…"}`) is kept for the rehype plugins. */
const META_LANGUAGES = new Set(['chart', 'mermaid'])
/** Rows shown in the table that stands in for a chart that cannot be drawn. */
const TABLE_ROWS = 50
/** A number as written in data; a code with a leading zero (`06`, `007`) stays text. */
const NUMBER = /^-?(0|[1-9]\d*)(\.\d+)?([eE][-+]?\d+)?$|^-?\.\d+$/

/** The entries of an object whose values are defined. */
const defined = (entries) =>
	Object.fromEntries(Object.entries(entries).filter(([, value]) => value !== undefined))

/**
 * The attributes of a fence's meta: `{#fig:map caption="Harbour map" inline}`.
 *
 * @param {string|null|undefined} meta - Text after the language
 * @returns {{ id?: string, caption?: string, flags: string[] }} - Id, caption and bare words
 */
export function parseFenceMeta(meta) {
	const text = String(meta ?? '')
		.trim()
		.replace(/^\{|\}$/g, '')
	const id = text.match(/(?:^|\s)#([\w:.-]+)/)?.[1]
	const caption = text.match(/caption="([^"]*)"/)?.[1]
	const flags = text
		.replace(/caption="[^"]*"/g, '')
		.split(/\s+/)
		.filter((word) => word && !word.startsWith('#'))
	return { ...defined({ id, caption }), flags }
}

/**
 * Remark plugin: records the meta of chart and Mermaid fences, in document order, before the
 * HTML stages (which do not keep it) — the rehype plugins take them back in the same order.
 *
 * @param {{ context: Object }} options - Render context (`fences`)
 * @returns {Function} - Transformer
 */
export function remarkFenceMeta({ context }) {
	return (tree) => {
		visit(tree, 'code', (node) => {
			if (META_LANGUAGES.has(node.lang)) context.fences[node.lang].push(parseFenceMeta(node.meta))
		})
	}
}

/** One CSV field (quoted, with `""` for a quote, or bare) and what ends it. Linear: the quoted
 * alternatives cannot overlap. */
const CSV_FIELD = /("(?:[^"]|"")*"|[^,\r\n"]*)(,|\r?\n|$)/g

const unquote = (raw) => (raw.startsWith('"') ? raw.slice(1, -1).replace(/""/g, '"') : raw)

/**
 * Splits CSV text into rows of fields: quoted fields (commas and line breaks inside them, `""`
 * for a quote), CRLF or LF line ends; blank lines are skipped.
 *
 * @param {string} text - CSV
 * @returns {string[][]} - Rows
 */
function csvRows(text) {
	const rows = []
	let row = []
	for (const [, raw, end] of text.matchAll(CSV_FIELD)) {
		row.push(unquote(raw))
		if (end === ',') continue
		rows.push(row)
		row = []
		if (end === '') break
	}
	return rows.filter((fields) => fields.some((value) => value !== ''))
}

/**
 * Rows of objects from CSV with a header line; numeric columns become numbers.
 *
 * @param {string} text - CSV
 * @returns {Array<Object>} - Rows
 */
export function parseCsv(text) {
	const [header = [], ...rows] = csvRows(text)
	// a column is numeric only when every value in it is a number: one code or label keeps it text
	const numeric = header.map((_, index) =>
		rows.every((row) => NUMBER.test((row[index] ?? '').trim()))
	)
	return rows.map((row) =>
		Object.fromEntries(
			header.map((name, index) => {
				const value = row[index] ?? ''
				return [name, numeric[index] ? Number(value) : value]
			})
		)
	)
}

/** The text of an asset: its in-memory content, else the file in the book folder. */
function readText(book, file) {
	const asset = (book.assets ?? []).find((candidate) => candidate.file === file)
	if (asset?.content !== undefined) return asset.content.toString()
	return fs.readFileSync(resolveInside(book.source, file), 'utf8')
}

/** A fallback's reason, and the rows to show with it. */
class ChartProblem extends Error {
	constructor(message, rows = null) {
		super(message)
		this.rows = rows
	}
}

/**
 * The book file a chart's data names, after recording a broken link when there is none.
 *
 * @throws {ChartProblem} - When the file is missing or outside the book
 */
function dataFile(data, index, context) {
	const file = isRelative(data) ? targetFile(data, context.item.file) : null
	if (file !== null && index.assets.has(file)) return file
	const reason = file === null ? 'outside-book' : 'file-not-found'
	context.broken.push({ from: context.item.id, href: data, reason })
	throw new ChartProblem(`its data ${data} is not a file of the book`)
}

/**
 * The rows a chart names: inline rows, or a CSV / JSON file of the book (a missing or outside
 * file is recorded as a broken link).
 *
 * @param {unknown} data - `data` from the chart JSON
 * @param {{ book: Object, index: Object, context: Object }} options - Plugin options
 * @returns {Array<Object>} - Rows
 * @throws {ChartProblem} - When the rows cannot be had
 */
function chartRows(data, { book, index, context }) {
	if (typeof data !== 'string') return data ?? []
	const file = dataFile(data, index, context)
	const text = readText(book, file)
	return /\.json$/i.test(file) ? JSON.parse(text) : parseCsv(text)
}

const element = (tagName, properties, children = []) => ({
	type: 'element',
	tagName,
	properties,
	children
})
const text = (value) => ({ type: 'text', value: String(value) })

/** A table of the first rows, standing in for a chart that cannot be drawn. */
function dataTable(rows) {
	const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))]
	const cells = (tag, values) =>
		element(
			'tr',
			{},
			values.map((value) => element(tag, {}, [text(value ?? '')]))
		)
	return element('table', {}, [
		element('thead', {}, [cells('th', columns)]),
		element(
			'tbody',
			{},
			rows.slice(0, TABLE_ROWS).map((row) =>
				cells(
					'td',
					columns.map((column) => row[column])
				)
			)
		)
	])
}

/** The last reveal step; later marks share it. */
const LAST_STEP = 11
const SERIES_PAINT = (value) => value && !['none', 'transparent', 'currentColor'].includes(value)

/** Roles a series path (line, area, pie slice) may carry: none, or presentation. */
const SERIES_ROLES = new Set([undefined, 'presentation'])

/** Whether a path is a series line, area or slice: painted in a palette colour. */
const isSeries = (node) =>
	node.tagName === 'path' &&
	SERIES_ROLES.has(node.properties.role) &&
	(SERIES_PAINT(node.properties.fill) || SERIES_PAINT(node.properties.stroke))

/** How a chart mark is revealed in a story: data marks rise, series lines and areas fade in. */
function revealOf(node) {
	if (node.properties.role === 'graphics-symbol') return 'rise'
	return isSeries(node) ? 'fade' : null
}

/**
 * Marks a chart's data marks to appear in order as their scene arrives (emaki pages only): each
 * gets `data-reveal` and a `data-reveal-step` in drawing order, the last steps shared.
 *
 * @param {Object} svg - The chart's hast svg
 * @returns {Object} - The same svg
 */
export function revealMarks(svg) {
	let step = 0
	visit(svg, 'element', (node) => {
		const reveal = ['rect', 'circle', 'path'].includes(node.tagName) ? revealOf(node) : null
		if (!reveal) return
		node.properties.dataReveal = reveal
		node.properties.dataRevealStep = String(Math.min(step++, LAST_STEP))
	})
	return svg
}

/** The chart figure: the drawing (or the stand-in table) and the caption. */
function chartFigure(drawing, caption, unavailable = false) {
	const className = unavailable ? ['chart', 'chart-unavailable'] : ['chart']
	const children = [
		...(drawing ? [drawing] : []),
		...(caption ? [element('figcaption', {}, [text(caption)])] : [])
	]
	return element('figure', { className }, children)
}

/** Parses a chart block's JSON, saying so when it cannot. */
function chartJson(source) {
	try {
		const parsed = JSON.parse(source)
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
			throw new Error('it must be an object')
		return parsed
	} catch (error) {
		throw new ChartProblem(`its JSON could not be read (${error.message})`)
	}
}

/**
 * The figure for a chart block's JSON: its rows fetched and the chart drawn.
 *
 * @throws {ChartProblem} - When it cannot be drawn (with the rows, when there are any)
 */
function drawnFigure(json, caption, options) {
	const spec = { ...json }
	const { data, width, height } = json
	for (const key of ['caption', 'data', 'width', 'height']) delete spec[key]
	const rows = chartRows(data, options)
	options.context.chartCount += 1
	const prefix = `user-content-chart${options.context.chartCount}-`
	try {
		const svg = renderChart({ spec, data: rows, width, height, label: caption, prefix })
		// in a story, the chart builds up as its scene arrives
		return chartFigure(isEmaki(options.context.item) ? revealMarks(svg) : svg, caption)
	} catch (error) {
		throw new ChartProblem(error.message, Array.isArray(rows) ? rows : null)
	}
}

/** The caption and data table shown for a chart that cannot be drawn, with a warning. */
function standIn(problem, caption, context) {
	// `source` lets validate report charts (but not, say, a missing Mermaid CLI)
	context.warnings.push({
		type: 'render',
		source: 'chart',
		from: context.item.id,
		file: context.item.file,
		message: `${context.item.file}: a chart could not be drawn: ${problem.message}`
	})
	const table = problem.rows?.length ? dataTable(problem.rows) : null
	return chartFigure(table, caption ?? 'Chart', true)
}

/**
 * Draws one chart block, or its stand-in with a warning.
 *
 * @param {string} source - Block text
 * @param {Object} meta - Fence meta (see parseFenceMeta)
 * @param {Object} options - Plugin options
 * @returns {Object} - hast figure
 */
function chartBlock(source, meta, options) {
	const { context } = options
	let caption = meta.caption
	try {
		const json = chartJson(source)
		caption = json.caption ?? caption
		return drawnFigure(json, caption, options)
	} catch (error) {
		return standIn(error, caption, context)
	}
}

/** The `<code>` of a ` ```chart ` block. */
function chartCode(node) {
	if (node.tagName !== 'pre') return undefined
	const code = node.children.find((child) => child.tagName === 'code')
	return (code?.properties.className ?? []).includes('language-chart') ? code : undefined
}

/**
 * Rehype plugin (after the sanitiser): replaces chart blocks with their figures.
 *
 * @param {{ target: string, index: Object, book: Object, context: Object }} options - Plugin options
 * @returns {Function} - Transformer
 */
export function rehypeCharts(options) {
	return (tree) => {
		visit(tree, 'element', (node, position, parent) => {
			const code = chartCode(node)
			if (!code) return undefined
			const meta = options.context.fences.chart.shift() ?? { flags: [] }
			const figure = chartBlock(toString(code), meta, options)
			// a figure id is numbered by rehypeFigures (figures.js)
			if (meta.id) figure.data = { figure: { id: meta.id } }
			parent.children[position] = figure
			return SKIP
		})
	}
}
