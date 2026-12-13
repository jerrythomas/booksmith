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

/** The drawn chart's SVG markup with styles inlined and runtime attributes removed. */
function staticMarkup(window, target) {
	const svg = target.querySelector('svg')
	if (!svg) throw new Error('the chart produced no SVG')
	const rules = styleRules(window)
	for (const element of [svg, ...svg.querySelectorAll('*')]) {
		inlineStyles(rules, element)
		stripRuntime(element)
	}
	return svg.outerHTML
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
		const clean = svgElement(staticMarkup(window, target), label || spec.title || 'Chart', prefix)
		clean.properties.viewBox = `0 0 ${width} ${height}`
		return clean
	} finally {
		stop()
		target.remove()
	}
}
