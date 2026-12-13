/**
 * Emaki stories written as JSON. A page names its story in front matter (`emaki: story.json`, a
 * file of the book); the story is checked against the published schema
 * (src/assets/emaki.schema.json) and turned into the equivalent directive Markdown, which the
 * emaki renderer (emaki.js) draws as it draws a story written by hand. Nothing is written back to
 * the page's file: the expansion lives only in the renderer's copy of the book.
 */
import fs from 'fs'
import { isRelative, targetFile } from './links.js'
import { resolveInside } from '../utils/paths.js'

const SCENE_ID = /^[a-z0-9][\w-]*$/i
const TRANSITIONS = ['fade', 'parallax', 'none']
const NOTICE =
	'\n\n*This story could not be read; `booksmith validate` lists what is wrong with it.*\n'

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const inRange = (value, low, high) => typeof value === 'number' && value >= low && value <= high

/**
 * Checks one optional field, adding a problem when it is present and not valid.
 *
 * @param {Array<string>} problems - Collected problems
 * @param {string} where - Path of the field (`scenes[1].width`)
 * @param {unknown} value - Its value
 * @param {[(value: unknown) => boolean, string]} rule - Test and what to say when it fails
 */
function optional(problems, where, value, [valid, message]) {
	if (value !== undefined && !valid(value)) problems.push(`${where} ${message}`)
}

const TEXT = [(value) => typeof value === 'string', 'must be text']
const FRACTION = [(value) => inRange(value, 0, 1), 'must be a number from 0 to 1']
const CHART = [isObject, 'must be a chart spec (an object)']

/** Rules for a layer's optional fields. */
const LAYER_FIELDS = [
	['depth', FRACTION],
	['image', TEXT],
	['alt', TEXT],
	['text', TEXT],
	['chart', CHART]
]

/** Checks one layer of a scene. */
function checkLayer(problems, where, layer) {
	if (!isObject(layer)) return problems.push(`${where} must be an object`)
	;['x', 'y']
		.filter((axis) => !inRange(layer[axis], 0, 1))
		.forEach((axis) => problems.push(`${where}.${axis} must be a number from 0 to 1`))
	LAYER_FIELDS.forEach(([field, rule]) =>
		optional(problems, `${where}.${field}`, layer[field], rule)
	)
	if (!(layer.image || layer.text || layer.chart))
		problems.push(`${where} needs an image, text or a chart`)
	return undefined
}

/** Checks a scene's choices against the story's scene ids. */
function checkChoices(problems, where, choices, ids) {
	if (!isObject(choices) || !Array.isArray(choices.options))
		return problems.push(`${where} must have a list of options`)
	optional(problems, `${where}.prompt`, choices.prompt, TEXT)
	choices.options.forEach((option, index) => {
		const at = `${where}.options[${index}]`
		if (!isObject(option) || typeof option.label !== 'string')
			return problems.push(`${at}.label must be text`)
		if (!ids.has(option.to)) problems.push(`${at}.to "${option.to}" is not a scene of the story`)
		return undefined
	})
	return undefined
}

/** Checks a scene's id: present, a slug, and not used before. */
function checkId(problems, where, id, seen) {
	if (typeof id !== 'string' || !SCENE_ID.test(id))
		return problems.push(`${where}.id is required (letters, digits, - and _)`)
	if (seen.has(id)) problems.push(`${where}.id "${id}" is used by an earlier scene`)
	seen.add(id)
	return undefined
}

/** Rules for a scene's optional fields. */
const SCENE_FIELDS = [
	['width', [(value) => inRange(value, 0.5, 10), 'must be a number from 0.5 to 10']],
	[
		'transition',
		[(value) => TRANSITIONS.includes(value), `must be one of ${TRANSITIONS.join(', ')}`]
	],
	['title', TEXT],
	['bg', TEXT],
	['text', TEXT],
	[
		'bgAlt',
		[
			(value) => typeof value === 'string' && !value.includes('"'),
			'must be text without double quotes'
		]
	],
	['chart', CHART]
]

/** Checks a scene's layers. */
function checkLayers(problems, where, layers) {
	if (layers === undefined) return
	if (!Array.isArray(layers)) return void problems.push(`${where}.layers must be a list`)
	layers.forEach((layer, at) => checkLayer(problems, `${where}.layers[${at}]`, layer))
}

/** Checks one scene. */
function checkScene(problems, scene, index, { ids, seen }) {
	const where = `scenes[${index}]`
	if (!isObject(scene)) return problems.push(`${where} must be an object`)
	checkId(problems, where, scene.id, seen)
	SCENE_FIELDS.forEach(([field, rule]) =>
		optional(problems, `${where}.${field}`, scene[field], rule)
	)
	checkLayers(problems, where, scene.layers)
	if (scene.choices !== undefined) checkChoices(problems, `${where}.choices`, scene.choices, ids)
	return undefined
}

/**
 * What is wrong with a story, as messages naming the path of each problem (empty when it is
 * valid). Follows src/assets/emaki.schema.json.
 *
 * @param {unknown} story - Parsed story JSON
 * @returns {string[]} - Problems
 */
export function storyProblems(story) {
	if (!isObject(story) || !Array.isArray(story.scenes)) return ['scenes must be a list of scenes']
	const ids = new Set(story.scenes.filter(isObject).map((scene) => scene.id))
	const problems = []
	const seen = new Set()
	story.scenes.forEach((scene, index) => checkScene(problems, scene, index, { ids, seen }))
	return problems
}

/** Text safe inside Markdown link or label brackets. */
const bracketed = (text) => String(text).replace(/[[\]\\]/g, '\\$&')

/** A chart as a fenced chart block. */
const chartBlock = (chart) => `\`\`\`chart\n${JSON.stringify(chart)}\n\`\`\``

/** A directive attribute list: `{#id key=value key="value with spaces"}`. */
function attributes(id, values) {
	const parts = Object.entries(values)
		.filter(([, value]) => value !== undefined)
		.map(([key, value]) =>
			/^[\w./-]+$/.test(String(value)) ? `${key}=${value}` : `${key}="${value}"`
		)
	return `{${[...(id ? [`#${id}`] : []), ...parts].join(' ')}}`
}

/** A layer's content: its picture, its text or its chart. */
function layerBody(layer) {
	if (layer.image) return `![${bracketed(layer.alt ?? '')}](${layer.image})`
	if (layer.chart) return chartBlock(layer.chart)
	return layer.text
}

/** One scene as directive Markdown (fences long enough that the scene's own Markdown cannot close them). */
function sceneMarkdown(scene) {
	const head = `:::::scene${attributes(scene.id, {
		bg: scene.bg,
		'bg-alt': scene.bgAlt,
		width: scene.width,
		transition: scene.transition
	})}`
	const layers = (scene.layers ?? []).map(
		(layer) =>
			`::::layer${attributes(null, { x: layer.x, y: layer.y, depth: layer.depth })}\n${layerBody(layer)}\n::::`
	)
	const choices = scene.choices
		? [
				`::::choice${scene.choices.prompt ? `[${bracketed(scene.choices.prompt)}]` : ''}\n${scene.choices.options
					.map((option) => `- [${bracketed(option.label)}](#${option.to})`)
					.join('\n')}\n::::`
			]
		: []
	const body = [scene.text, scene.chart && chartBlock(scene.chart), ...layers, ...choices].filter(
		Boolean
	)
	return [head, ...body, ':::::'].join('\n\n')
}

/**
 * A valid story as directive Markdown.
 *
 * @param {{ scenes: Array<Object> }} story - Story
 * @returns {string} - Markdown
 */
export function storyMarkdown(story) {
	return story.scenes.map(sceneMarkdown).join('\n\n')
}

/** The text of a book asset: in memory, or the file in the book folder. */
function readAsset(book, file) {
	const asset = (book.assets ?? []).find((candidate) => candidate.file === file)
	if (asset?.content !== undefined) return asset.content.toString()
	return fs.readFileSync(resolveInside(book.source, file), 'utf8')
}

/** Parses a story file's JSON, as a list of problems when it cannot be read. */
function parsedStory(text) {
	try {
		return { story: JSON.parse(text), problems: [] }
	} catch (error) {
		return { story: null, problems: [`is not valid JSON (${error.message})`] }
	}
}

/** The book file a page's story names, or null when it names no file of the book. */
function storyFile(item, assets) {
	const file = isRelative(item.emaki) ? targetFile(item.emaki, item.file ?? '') : null
	return file !== null && assets.has(file) ? file : null
}

/** A broken link for a story file that is not in the book. */
function missingStory(item) {
	const reason = isRelative(item.emaki) ? 'file-not-found' : 'outside-book'
	return { from: item.id, href: item.emaki, reason }
}

/** A story file's problems: unreadable JSON, or what breaks the schema. */
function problemsOf(parsed) {
	return parsed.problems.length ? parsed.problems : storyProblems(parsed.story)
}

/**
 * The story page as the renderer sees it, with what went wrong on the way.
 *
 * @param {Object} item - Content item with `emaki` (its story file)
 * @param {Object} book - Book
 * @param {Set<string>} assets - Book asset paths
 * @returns {{ item: Object, warnings: Array<Object>, broken: Array<Object> }} - Expanded item and
 *   the problems to report when it is rendered
 */
function expandStory(item, book, assets) {
	const asEmaki = { ...item, layout: 'emaki' }
	const file = storyFile(item, assets)
	if (!file) return { item: asEmaki, warnings: [], broken: [missingStory(item)] }
	const parsed = parsedStory(readAsset(book, file))
	const problems = problemsOf(parsed)
	const warnings = problems.map((problem) => ({
		type: 'render',
		source: 'story',
		from: item.id,
		file: item.file,
		message: `${file}: ${problem}`
	}))
	const story = problems.length ? NOTICE : `\n\n${storyMarkdown(parsed.story)}\n`
	return { item: { ...asEmaki, content: `${item.content ?? ''}${story}` }, warnings, broken: [] }
}

/**
 * The book as the renderer sees it: every page that names a JSON story (`emaki:` in front
 * matter) carries the story as directive Markdown. Also returns, by page id, the warnings and
 * broken links to report when that page is rendered.
 *
 * @param {Object} book - Book
 * @returns {{ book: Object, problems: Map<string, { warnings: Array, broken: Array }> }} - Expanded
 *   book and problems
 */
export function withStories(book) {
	const assets = new Set((book.assets ?? []).map((asset) => asset.file))
	const problems = new Map()
	const contents = (book.contents ?? []).map((item) => {
		if (typeof item.emaki !== 'string') return item
		const expanded = expandStory(item, book, assets)
		problems.set(item.id, { warnings: expanded.warnings, broken: expanded.broken })
		return expanded.item
	})
	return { book: problems.size ? { ...book, contents } : book, problems }
}
