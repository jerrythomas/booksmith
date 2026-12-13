import { defaultSchema, sanitize } from 'hast-util-sanitize'

/** Attribute values allowed only when every url(...) they contain points at a local #id. */
const LOCAL_URLS_ONLY = /^(?![\s\S]*url\(\s*['"]?(?!#))[\s\S]*$/i

const SVG_TAGS = [
	'svg',
	'g',
	'path',
	'rect',
	'circle',
	'ellipse',
	'line',
	'polyline',
	'polygon',
	'text',
	'tspan',
	'defs',
	'linearGradient',
	'radialGradient',
	'stop',
	'title',
	'desc',
	'symbol',
	'use',
	'marker',
	'clipPath',
	'mask',
	'pattern'
]

const SVG_ATTRIBUTES = [
	'viewBox',
	'width',
	'height',
	'x',
	'y',
	'x1',
	'y1',
	'x2',
	'y2',
	'cx',
	'cy',
	'r',
	'rx',
	'ry',
	'dx',
	'dy',
	'd',
	'points',
	'transform',
	'opacity',
	'fillOpacity',
	'fillRule',
	'strokeWidth',
	'strokeOpacity',
	'strokeDashArray',
	'strokeLinecap',
	'strokeLinejoin',
	'strokeMiterlimit',
	'textAnchor',
	'dominantBaseline',
	'fontFamily',
	'fontSize',
	'fontWeight',
	'fontStyle',
	'offset',
	'stopColor',
	'stopOpacity',
	'gradientUnits',
	'gradientTransform',
	'patternUnits',
	'clipPathUnits',
	'markerWidth',
	'markerHeight',
	'markerUnits',
	'refX',
	'refY',
	'orient',
	'preserveAspectRatio',
	'visibility',
	'vectorEffect',
	'xmlns',
	'xmlnsXLink',
	// emaki: marks an element to animate in as its scene scrolls into view
	['dataReveal', 'fade', 'rise', 'zoom', ''],
	// emaki: the order a chart's marks appear in (0–11)
	['dataRevealStep', /^(\d|1[01])$/],
	'className',
	'role',
	'ariaLabel',
	'ariaHidden',
	...['fill', 'stroke', 'clipPath', 'mask', 'markerStart', 'markerMid', 'markerEnd'].map((name) => [
		name,
		LOCAL_URLS_ONLY
	])
]

const NUMBER = /^\d+(\.\d+)?$/

/**
 * The markup emaki directives render to (see emaki.js): fixed classes and validated data-*
 * values. Raw HTML may use the same vocabulary, which is harmless.
 */
const EMAKI_ATTRIBUTES = {
	section: [
		['className', 'emaki-scene'],
		['dataSceneId', /^[a-z0-9][\w-]*$/i],
		['dataBg', /^[^\s"'<>]+$/],
		'dataBgAlt',
		['dataWidth', NUMBER],
		['dataTransition', 'fade', 'parallax', 'none']
	],
	div: [
		...(defaultSchema.attributes.div ?? []),
		['className', 'emaki-layer', 'emaki-choice'],
		['dataX', NUMBER],
		['dataY', NUMBER],
		['dataDepth', NUMBER]
	],
	p: [...(defaultSchema.attributes.p ?? []), ['className', 'emaki-choice-prompt']]
}

/**
 * GitHub's sanitisation schema plus a safe SVG subset: drawing elements and presentational
 * attributes only. No script, style, foreignObject, event handlers or external references;
 * <use> may only point at an id in the same document.
 */
export const SANITIZE_SCHEMA = {
	...defaultSchema,
	tagNames: [...defaultSchema.tagNames, ...SVG_TAGS],
	attributes: {
		...defaultSchema.attributes,
		...EMAKI_ATTRIBUTES,
		...Object.fromEntries(SVG_TAGS.map((tag) => [tag, SVG_ATTRIBUTES])),
		use: [...SVG_ATTRIBUTES, ['href', /^#/], ['xLinkHref', /^#/]]
	},
	strip: [...defaultSchema.strip, 'style']
}

/**
 * Sanitises a hast tree (for example a parsed SVG file) with the renderer's schema.
 *
 * @param {Object} node - hast node
 * @param {string} [clobberPrefix] - Prefix for ids and names (defaults to `user-content-`)
 * @param {Object} [schema] - Schema to apply (defaults to the renderer's)
 * @returns {Object} - Sanitised copy
 */
export function sanitizeNode(
	node,
	clobberPrefix = SANITIZE_SCHEMA.clobberPrefix,
	schema = SANITIZE_SCHEMA
) {
	return sanitize(node, { ...schema, clobberPrefix })
}
