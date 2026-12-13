/**
 * JSON charts, drawn once at build time as static SVG. `@rokkit/chart` registers its marks when
 * mounted, so server rendering alone leaves charts without bars; instead the prebuilt chart
 * bundle (src/assets/viewer/chart.js, see scripts/build-viewer.js) runs in a jsdom window through
 * jsdom's own VM context — never on Node's globals — and the finished SVG is made static: styles
 * become presentation attributes, the theme's ink tones become `currentColor` (so axes and labels
 * follow the page in light, sepia and dark, and the reader's colours in an EPUB), and classes and
 * data attributes go. The result passes the same sanitiser as any inline SVG.
 */
import fs from 'fs'
import vm from 'vm'
import { fileURLToPath } from 'url'
import { JSDOM, VirtualConsole } from 'jsdom'
import postcss from 'postcss'
import { svgElement } from './images.js'

const BUNDLE = fileURLToPath(new URL('../assets/viewer/chart.js', import.meta.url))
export const CHART_SIZE = { width: 640, height: 400 }

/** Theme tokens the chart's CSS uses, as the colour and opacity they become. */
const TOKENS = {
	ink: ['currentColor', 1],
	'ink-mute': ['currentColor', 0.75],
	'ink-soft': ['currentColor', 0.65],
	'ink-faint': ['currentColor', 0.55],
	'paper-edge': ['currentColor', 0.3]
}
/** Styles copied onto elements as SVG presentation attributes. */
const PRESENTATION = [
	'fill',
	'stroke',
	'stroke-width',
	'stroke-dasharray',
	'opacity',
	'fill-opacity',
	'stroke-opacity',
	'font-size',
	'font-weight',
	'text-anchor',
	'dominant-baseline'
]
const COLOUR = new Set(['fill', 'stroke'])

let sandbox = null

/** The jsdom window the chart bundle runs in, created and loaded on first use. */
function chartWindow() {
	if (sandbox) return sandbox
	const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
		runScripts: 'outside-only',
		pretendToBeVisual: true,
		// the chart library's advice (missing radar axes and the like) is not the build's output
		virtualConsole: new VirtualConsole()
	})
	const { window } = dom
	window.ResizeObserver = class {
		observe() {}
		unobserve() {}
		disconnect() {}
	}
	window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
	new vm.Script(fs.readFileSync(BUNDLE, 'utf8'), { filename: 'chart.js' }).runInContext(
		dom.getInternalVMContext()
	)
	sandbox = window
	return sandbox
}

/**
 * A style value with its `var(--token, fallback)` references resolved for a static SVG: theme ink
 * tones become `currentColor` (their opacity is returned alongside), anything else its fallback.
 *
 * @param {string} value - Declared style value
 * @returns {[string, number|null]} - Static value and the opacity a token implies
 */
function staticValue(value) {
	const match = value.match(/^var\(\s*--([\w-]+)\s*(?:,\s*(.*))?\)$/s)
	if (!match) return [value.trim(), null]
	const [, name, fallback = ''] = match
	if (TOKENS[name]) return TOKENS[name]
	return staticValue(fallback)
}

/** Sets one presentation attribute from a declared style, with the opacity a token implies. */
function setPresentation(element, name, declared) {
	const [value, opacity] = staticValue(declared)
	if (!value) return
	element.setAttribute(name, value)
	if (COLOUR.has(name) && opacity !== null && opacity < 1)
		element.setAttribute(`${name}-opacity`, String(opacity))
}

/**
 * The presentation declarations of the chart's stylesheets, in document order. Read from the
 * style text rather than jsdom's computed styles, which drop values written with `var()` (the
 * grid's opacity and dashes, for one).
 *
 * @param {Window} window - The chart window
 * @returns {Array<{ selector: string, declarations: Array<[string, string]> }>} - Rules
 */
function styleRules(window) {
	const rules = []
	for (const style of window.document.querySelectorAll('style')) {
		postcss.parse(style.textContent).walkRules((rule) => {
			const declarations = []
			rule.walkDecls((declaration) => {
				if (PRESENTATION.includes(declaration.prop))
					declarations.push([declaration.prop, declaration.value])
			})
			if (declarations.length) rules.push({ selector: rule.selector, declarations })
		})
	}
	return rules
}

/** Whether an element matches a selector (selectors jsdom cannot evaluate never match). */
function matches(element, selector) {
	try {
		return element.matches(selector)
	} catch {
		return false
	}
}

/** Copies the declarations of the rules that match an element onto it as presentation attributes. */
function inlineStyles(rules, element) {
	const declared = new Map()
	for (const { selector, declarations } of rules)
		if (matches(element, selector))
			declarations.forEach(([name, value]) => declared.set(name, value))
	for (const [name, value] of declared)
		if (!element.hasAttribute(name)) setPresentation(element, name, value)
}

/** Removes what a static SVG has no use for: classes and data attributes. */
function stripRuntime(element) {
	for (const { name } of [...element.attributes])
		if (name === 'class' || name.startsWith('data-')) element.removeAttribute(name)
}

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)

/** What a drawable chart needs, and what to say when it is missing. */
const CHECKS = [
	[(spec) => isObject(spec), 'the chart spec must be an object'],
	[
		(spec) => spec.geoms === undefined || Array.isArray(spec.geoms),
		'geoms must be a list, like [{ "type": "bar" }]'
	],
	[
		(_, data) => Array.isArray(data) && data.every(isObject),
		'data must be a list of rows (objects)'
	]
]

/**
 * Checks a chart before drawing it.
 *
 * @param {Object} spec - Rokkit chart spec
 * @param {unknown} data - Rows
 * @throws {Error} - Saying what is wrong
 */
function checkChart(spec, data) {
	const problem = CHECKS.find(([valid]) => !valid(spec, data))
	if (problem) throw new Error(problem[1])
}

const CHART_DEFAULTS = { ...CHART_SIZE, label: '', prefix: 'user-content-chart-' }

const SVG_NS = 'http://www.w3.org/2000/svg'
/** Height of the title strip above each small-multiple panel. */
const PANEL_TITLE = 22

/** An SVG element in the chart window with the given attributes. */
function svgNode(window, tag, attributes) {
	const node = window.document.createElementNS(SVG_NS, tag)
	Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, String(value)))
	return node
}

/** A panel's title, centred above it in the text colour. */
function panelTitle(window, text, x, y) {
	const title = svgNode(window, 'text', {
		x,
		y,
		'text-anchor': 'middle',
		'font-size': 13,
		fill: 'currentColor'
	})
	title.textContent = text ?? ''
	return title
}

/**
 * Small multiples, drawn as one SVG per panel inside HTML boxes, composed into a single SVG: each
 * panel nested at its place in the grid, under its title.
 *
 * @param {Window} window - The chart window
 * @param {Element} target - Where the chart was drawn
 * @param {Element[]} panels - One SVG per panel, in order
 * @param {{ cols?: number }} [facet] - The spec's facet (its column count)
 * @returns {{ svg: Element, width: number, height: number }} - The composed SVG and its size
 */
function composePanels(window, target, panels, facet) {
	const titles = [...target.querySelectorAll('[data-facet-title]')].map(
		(title) => title.textContent
	)
	const [panelWidth, panelHeight] = ['width', 'height'].map((name) =>
		Number(panels[0].getAttribute(name))
	)
	const columns = Math.max(1, facet?.cols ?? Math.min(panels.length, 3))
	const rows = Math.ceil(panels.length / columns)
	const width = columns * panelWidth
	const height = rows * (panelHeight + PANEL_TITLE)
	const svg = svgNode(window, 'svg', { width, height })
	panels.forEach((panel, index) => {
		const x = (index % columns) * panelWidth
		const top = Math.floor(index / columns) * (panelHeight + PANEL_TITLE)
		svg.append(panelTitle(window, titles[index], x + panelWidth / 2, top + 15))
		panel.setAttribute('x', String(x))
		panel.setAttribute('y', String(top + PANEL_TITLE))
		svg.append(panel)
	})
	return { svg, width, height }
}

/**
 * The drawn chart as one static SVG — styles inlined, runtime attributes removed, small multiples
 * composed — with its size.
 *
 * @returns {{ markup: string, width: number, height: number }} - SVG markup and size
 */
function staticMarkup(window, target, size, facet) {
	const svgs = [...target.querySelectorAll('svg')].filter(
		(svg) => !svg.parentElement.closest('svg')
	)
	if (svgs.length === 0) throw new Error('the chart produced no SVG')
	const rules = styleRules(window)
	for (const svg of svgs)
		for (const element of [svg, ...svg.querySelectorAll('*')]) {
			inlineStyles(rules, element)
			stripRuntime(element)
		}
	if (svgs.length === 1) return { markup: svgs[0].outerHTML, ...size }
	const { svg, width, height } = composePanels(window, target, svgs, facet)
	return { markup: svg.outerHTML, width, height }
}

/**
 * Draws a chart as a static, sanitised SVG.
 *
 * @param {{ spec: Object, data: Array<Object>, width?: number, height?: number, label?: string,
 *   prefix?: string }} chart - Rokkit spec and rows; size in pixels (the viewBox, so it scales);
 *   its accessible name; the id prefix unique to it on the page
 * @returns {Object} - hast svg element
 * @throws {Error} - When the chart cannot be drawn
 */
export function renderChart(chart) {
	// a size left undefined (a chart block without one) takes the default
	const given = Object.fromEntries(Object.entries(chart).filter(([, value]) => value !== undefined))
	const { spec, data, width, height, label, prefix } = { ...CHART_DEFAULTS, ...given }
	checkChart(spec, data)
	const window = chartWindow()
	const target = window.document.createElement('div')
	window.document.body.append(target)
	const stop = window.booksmithChart.render(target, { spec, data, width, height })
	try {
		const drawn = staticMarkup(window, target, { width, height }, spec.facet)
		const clean = svgElement(drawn.markup, label || spec.title || 'Chart', prefix)
		clean.properties.viewBox = `0 0 ${drawn.width} ${drawn.height}`
		return clean
	} finally {
		stop()
		target.remove()
	}
}
