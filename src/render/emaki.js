/**
 * Emaki (horizontal picture-scroll) stories. On pages with `layout: emaki`, `scene`, `layer` and
 * `choice` container directives become sections, positioned layers and choice lists. The
 * Markdown side only records validated attributes as data-* properties, which pass the
 * sanitiser; the hast side, run after it, turns them into ids, styles and an inlined background.
 */
import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkDirective from 'remark-directive'
import { visit, SKIP } from 'unist-util-visit'
import { toString } from 'hast-util-to-string'
import { isRelative, targetFile } from './links.js'

export const EMAKI_LAYOUT = 'emaki'
const SCENE_ID = /^[a-z0-9][\w-]*$/i
const TRANSITIONS = new Set(['fade', 'parallax', 'none'])
const DIRECTIVES = new Set(['containerDirective', 'leafDirective', 'textDirective'])
const SCENE_LINK = /\[\[([a-z0-9][\w-]*)\]\]/gi
const HEADING = /^h[1-6]$/

/** Whether a content item is an emaki story: `layout: emaki`, or a JSON story (`emaki: story.json`). */
export const isEmaki = (item) => item?.layout === EMAKI_LAYOUT || typeof item?.emaki === 'string'

/**
 * A number from an attribute, inside bounds, or the fallback.
 *
 * @param {string|undefined} value - Attribute value
 * @param {[number, number]} bounds - Inclusive range
 * @param {number} fallback - Default
 * @returns {number} - Number
 */
function bounded(value, [low, high], fallback) {
	const number = Number(value)
	return value !== undefined && value !== '' && number >= low && number <= high ? number : fallback
}

/** The source text a node was parsed from. */
const sourceOf = (node, markdown) =>
	markdown.slice(node.position.start.offset, node.position.end.offset)

/**
 * An unknown directive put back as the text it was written as. Containers keep their content
 * between their (literal) fences.
 *
 * @param {Object} node - Directive node
 * @param {string} markdown - Page source
 * @returns {Array<Object>} - Replacement nodes
 */
function restored(node, markdown) {
	if (node.type !== 'containerDirective') return [{ type: 'text', value: sourceOf(node, markdown) }]
	const [open] = sourceOf(node, markdown).split('\n')
	const fence = open.match(/^\s*:+/)[0].trim()
	const paragraph = (value) => ({ type: 'paragraph', children: [{ type: 'text', value }] })
	return [paragraph(open), ...node.children, paragraph(fence)]
}

/** Sets the element a Markdown node becomes. */
function become(node, tagName, properties) {
	node.data = { ...node.data, hName: tagName, hProperties: properties }
}

/**
 * The scene's id: the one written when it is a valid, unused slug, else `scene-N`.
 *
 * @param {Object} attributes - Directive attributes
 * @param {number} number - 1-based scene number
 * @param {Set<string>} used - Ids taken so far
 * @returns {string} - Id
 */
function sceneId(attributes, number, used) {
	const wanted = attributes.id
	const id = SCENE_ID.test(wanted ?? '') && !used.has(wanted) ? wanted : `scene-${number}`
	used.add(id)
	return id
}

/** Converters for the known directives, given the node, its attributes and the page state. */
const CONVERT = {
	scene(node, attributes, state) {
		state.count += 1
		become(node, 'section', {
			className: ['emaki-scene'],
			dataSceneId: sceneId(attributes, state.count, state.used),
			dataBg: attributes.bg,
			dataBgAlt: attributes['bg-alt'],
			dataWidth: String(bounded(attributes.width, [0.5, 10], 1)),
			dataTransition: TRANSITIONS.has(attributes.transition) ? attributes.transition : 'parallax'
		})
	},
	layer(node, attributes) {
		become(node, 'div', {
			className: ['emaki-layer'],
			dataX: String(bounded(attributes.x, [0, 1], 0)),
			dataY: String(bounded(attributes.y, [0, 1], 0)),
			dataDepth: String(bounded(attributes.depth, [0, 1], 0))
		})
	},
	choice(node) {
		become(node, 'div', { className: ['emaki-choice'] })
		const label = node.children[0]
		if (label?.data?.directiveLabel) become(label, 'p', { className: ['emaki-choice-prompt'] })
	}
}

/**
 * Splits `[[scene-id]]` in a text node into links to that scene.
 *
 * @param {string} value - Text
 * @returns {Array<Object>|null} - Replacement nodes, or null when there is no scene link
 */
function sceneLinks(value) {
	const parts = []
	let last = 0
	for (const match of value.matchAll(SCENE_LINK)) {
		if (match.index > last) parts.push({ type: 'text', value: value.slice(last, match.index) })
		parts.push({ type: 'link', url: `#${match[1]}`, children: [{ type: 'text', value: match[1] }] })
		last = match.index + match[0].length
	}
	if (parts.length === 0) return null
	if (last < value.length) parts.push({ type: 'text', value: value.slice(last) })
	return parts
}

/** Visitor step for a directive: convert a known one, put any other back as text. */
function directive(node, [index, parent], { markdown, state }) {
	const convert = node.type === 'containerDirective' ? CONVERT[node.name] : undefined
	if (convert) return void convert(node, node.attributes ?? {}, state)
	parent.children.splice(index, 1, ...restored(node, markdown))
	return index
}

/** Visitor step for text outside links: `[[scene-id]]` becomes a link. */
function linkScenes(node, [index, parent]) {
	if (node.type !== 'text' || parent.type === 'link') return undefined
	const parts = sceneLinks(node.value)
	if (!parts) return undefined
	parent.children.splice(index, 1, ...parts)
	return [SKIP, index + parts.length]
}

/**
 * Remark plugin (after remark-directive): converts scene, layer and choice directives, puts any
 * other directive back as text, and turns `[[scene-id]]` into links.
 *
 * @param {{ context: Object }} options - Render context (`item.content` is the page source)
 * @returns {Function} - Transformer
 */
export function remarkEmaki({ context }) {
	return (tree) => {
		const markdown = context.item.content ?? ''
		const state = { count: 0, used: new Set() }
		visit(tree, (node, index, parent) =>
			DIRECTIVES.has(node.type)
				? directive(node, [index, parent], { markdown, state })
				: linkScenes(node, [index, parent])
		)
	}
}

const hasClass = (node, name) =>
	node.type === 'element' && (node.properties.className ?? []).includes(name)

/** The text of the first heading in a scene, or undefined. */
function firstHeading(scene) {
	let title
	visit(scene, 'element', (node) => {
		if (title === undefined && HEADING.test(node.tagName)) title = toString(node)
	})
	return title
}

/** The book file a relative source points at, or null when the book has no such file. */
function bookFile(src, index, context) {
	const file = targetFile(src, context.item.file ?? '')
	return file !== null && index.assets.has(file) ? file : null
}

/**
 * The wrapper of a scene background: an image the images plugin inlines (and checks), hidden
 * from assistive technology unless it has alt text.
 *
 * @param {string} src - Background as written
 * @param {string} [alt] - Its accessible name
 * @returns {Object} - hast element
 */
function backgroundElement(src, alt = '') {
	const image = {
		type: 'element',
		tagName: 'img',
		properties: { src, alt },
		children: [],
		data: { inline: true }
	}
	const hidden = alt ? {} : { ariaHidden: 'true' }
	return {
		type: 'element',
		tagName: 'div',
		properties: { className: ['emaki-bg'], ...hidden },
		children: [image]
	}
}

/**
 * The scene's background as a decorative (or labelled) wrapper around an image the images
 * plugin inlines; also the thumbnail URL when it is a file of the book.
 *
 * @param {Object} scene - Section element with a `data-bg` (data-* still set)
 * @param {{ target: string, index: Object, context: Object }} options - Plugin options
 * @returns {{ element: Object|null, thumb: string|null }} - Background and thumbnail
 */
function background(scene, { target, index, context }) {
	const { dataBg: src, dataBgAlt: alt } = scene.properties
	if (!isRelative(src)) {
		context.warnings.push(`${context.item.file}: scene background ${src} is not a file of the book`)
		return { element: null, thumb: null }
	}
	const file = bookFile(src, index, context)
	// the site also serves the file itself, for the minimap thumbnail
	if (file && target === 'site') context.assets.add(file)
	return { element: backgroundElement(src, alt), thumb: file ? `/${file}` : null }
}

/** Turns a scene's validated data-* properties into its id, width and background. */
function placeScene(scene, options) {
	const { dataSceneId: id, dataWidth: width, dataTransition: transition } = scene.properties
	const { element, thumb } = scene.properties.dataBg
		? background(scene, options)
		: { element: null, thumb: null }
	scene.properties = {
		className: ['emaki-scene'],
		id,
		style: `--width:${width}`,
		dataTransition: transition
	}
	if (element) scene.children.unshift(element)
	options.context.scenes.push({ id, title: firstHeading(scene) ?? id, thumb })
}

/** Turns a layer's validated data-* properties into its position style. */
function placeLayer(layer) {
	const { dataX: x, dataY: y, dataDepth: depth } = layer.properties
	layer.properties = { className: ['emaki-layer'], style: `--x:${x};--y:${y};--depth:${depth}` }
}

/**
 * Rehype plugin, after the sanitiser and before slugs, links and images: scene ids, sizes,
 * backgrounds and layer positions. Only our own validated values are written into styles.
 *
 * @param {{ target: string, index: Object, context: Object }} options - Plugin options
 * @returns {Function} - Transformer
 */
export function rehypeEmakiScenes(options) {
	return (tree) => {
		if (!isEmaki(options.context.item)) return
		visit(tree, 'element', (node) => {
			if (hasClass(node, 'emaki-scene') && node.tagName === 'section') placeScene(node, options)
			else if (hasClass(node, 'emaki-layer')) placeLayer(node)
		})
	}
}

/**
 * Rehype plugin, after rehype-slug: a heading whose generated id is a scene's id (`## Dawn` in
 * scene `dawn`) gets `<id>-title`, so ids stay unique.
 *
 * @param {{ context: Object }} options - Render context
 * @returns {Function} - Transformer
 */
export function rehypeEmakiHeadings({ context }) {
	return (tree) => {
		const scenes = new Set(context.scenes.map((scene) => scene.id))
		if (scenes.size === 0) return
		visit(tree, 'element', (node) => {
			if (HEADING.test(node.tagName) && scenes.has(node.properties.id))
				node.properties.id = `${node.properties.id}-title`
		})
	}
}

const sceneParser = unified().use(remarkParse).use(remarkDirective)

/**
 * The scene ids of an emaki page's Markdown, as the renderer will assign them.
 *
 * @param {string} markdown - Page body
 * @returns {Array<string>} - Scene ids in order
 */
export function sceneIds(markdown) {
	const ids = []
	const used = new Set()
	visit(sceneParser.parse(markdown), 'containerDirective', (node) => {
		if (node.name === 'scene') ids.push(sceneId(node.attributes ?? {}, ids.length + 1, used))
	})
	return ids
}
