import fs from 'fs'
import { fromHtml } from 'hast-util-from-html'
import { visit, SKIP } from 'unist-util-visit'
import { targetFile, isRelative, CLOBBER_PREFIX } from './links.js'
import { resolveInside } from '../utils/paths.js'
import { sanitizeNode } from './sanitize.js'

/** `{inline}`, `{#fig:map}` or both, written right after an image. */
const MARKER = /^\{([^{}]*)\}/
/** What a marker may hold: `inline` and a figure id. */
const MARKER_WORD = /^(inline|#fig:[\w:.-]+)$/

/** The words of a marker at the start of some text, and its length. */
function markerParts(text) {
	const match = text.match(MARKER)
	if (!match) return { words: [], length: 0 }
	return { words: match[1].trim().split(/\s+/).filter(Boolean), length: match[0].length }
}
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'
/** Marks an image whose source could not be resolved. */
const BROKEN = Symbol('broken image')
const SVG_FILE = /\.svg$/i
const XML_PROLOGUE = /<\?xml[^>]*\?>|<!DOCTYPE[^>]*>/gi

/**
 * Reads the text of an SVG asset: in-memory content first, else the file in the book folder.
 *
 * @param {Object} book - Book with `assets` and optionally `source`
 * @param {string} file - Book-relative asset path
 * @returns {string} - SVG markup
 */
function readSvg(book, file) {
	const asset = (book.assets ?? []).find((candidate) => candidate.file === file)
	if (asset?.content !== undefined) return asset.content.toString()
	return fs.readFileSync(resolveInside(book.source, file), 'utf8')
}

/**
 * The prefixed form of one SVG attribute value, if it is an internal reference.
 *
 * @param {string} name - hast property name
 * @param {string} value - Attribute value
 * @param {string} prefix - Prefix the sanitiser gave the ids
 * @returns {string} - Value with `#id` / `url(#id)` references prefixed
 */
function prefixedValue(name, value, prefix) {
	if ((name === 'href' || name === 'xLinkHref') && value.startsWith('#')) {
		return `#${prefix}${value.slice(1)}`
	}
	return value.replace(/url\(\s*(['"]?)#/g, `url($1#${prefix}`)
}

/**
 * Points an SVG's internal references (`href="#id"`, `url(#id)`) at its prefixed ids, so
 * gradients, markers and <use> keep working after the sanitiser renames the ids.
 *
 * @param {Object} svg - Sanitised hast svg element
 * @param {string} prefix - Prefix the sanitiser gave the ids
 * @returns {Object} - The same element
 */
function prefixReferences(svg, prefix) {
	visit(svg, 'element', (node) => {
		for (const [name, value] of Object.entries(node.properties)) {
			if (typeof value === 'string') node.properties[name] = prefixedValue(name, value, prefix)
		}
	})
	return svg
}

/**
 * Parses and sanitises SVG markup into a hast `<svg>` element labelled for assistive technology.
 *
 * @param {string} markup - SVG file text
 * @param {string} label - Accessible name (the image's alt text)
 * @param {string} prefix - Id prefix unique to this SVG on the page
 * @returns {Object|undefined} - hast element, or undefined if there is no <svg> root
 */
export function svgElement(markup, label, prefix) {
	const root = fromHtml(markup.replace(XML_PROLOGUE, ''), { fragment: true })
	const svg = root.children.find((node) => node.type === 'element' && node.tagName === 'svg')
	if (!svg) return undefined
	const clean = prefixReferences(sanitizeNode(svg, prefix), prefix)
	clean.properties = { ...clean.properties, xmlns: SVG_NAMESPACE, role: 'img', ariaLabel: label }
	return clean
}

/**
 * The attributes of a marker written after an image (`{inline}`, `{#fig:map}`, `{#fig:map inline}`),
 * or null when the text does not start with one.
 *
 * @param {string} text - Text following the image
 * @returns {{ id?: string, inline: boolean, length: number }|null} - Figure id, whether to inline,
 *   and how many characters the marker takes
 */
export function imageMarker(text) {
	const { words, length } = markerParts(text)
	const ids = words.filter((word) => word.startsWith('#'))
	if (words.length === 0 || ids.length > 1 || !words.every((word) => MARKER_WORD.test(word)))
		return null
	return { ...(ids[0] ? { id: ids[0].slice(1) } : {}), inline: words.includes('inline'), length }
}

/**
 * Removes the marker written right after an image, returning what it said.
 *
 * @param {Object} parent - Parent of the image
 * @param {number} index - Position of the image
 * @returns {{ id?: string, inline: boolean }|null} - The marker, or null when there is none
 */
function takeMarker(parent, index) {
	const next = parent.children[index + 1]
	const marker = next?.type === 'text' ? imageMarker(next.value) : null
	if (!marker) return null
	next.value = next.value.slice(marker.length)
	if (next.value === '') parent.children.splice(index + 1, 1)
	return marker
}

/**
 * The book file an image source points at, or BROKEN after recording why it is broken.
 *
 * @param {string} src - Image source as written
 * @param {Object} index - Result of indexBook
 * @param {Object} context - Render context (`item`, `broken`)
 * @returns {string|symbol} - Book-relative asset path, or BROKEN
 */
function checkedSource(src, index, context) {
	const file = targetFile(src, context.item.file ?? '')
	if (file !== null && index.assets.has(file)) return file
	const reason = file === null ? 'outside-book' : 'file-not-found'
	context.broken.push({ from: context.item.id, href: src, reason })
	return BROKEN
}

/**
 * The book file a relative image points at; undefined for other elements, external images and
 * broken sources (which are recorded).
 *
 * @param {Object} node - hast element
 * @param {Object} index - Result of indexBook
 * @param {Object} context - Render context (`item`, `broken`)
 * @returns {string|undefined} - Book-relative asset path
 */
function imageFile(node, index, context) {
	const src = node.tagName === 'img' ? node.properties.src : undefined
	return isRelative(src) ? checkedSource(src, index, context) : undefined
}

/** Whether an image should be inlined: marked `{inline}`, asked for by a plugin, or by the page. */
const wantsInline = (node, marked, context) =>
	marked || Boolean(node.data?.inline) || context.item.svg === 'inline'

/**
 * The inline SVG element to use in place of an image, if it should be inlined.
 *
 * @param {Object} node - img element
 * @param {string} file - Book-relative asset path
 * @param {boolean} marked - Whether the image's marker asked for it to be inlined
 * @param {Object} options - `{ book, context }`
 * @returns {Object|undefined} - hast svg element
 */
function inlineSvg(node, file, marked, { book, context }) {
	if (!wantsInline(node, marked, context) || !SVG_FILE.test(file)) return undefined
	context.svgCount += 1
	const prefix = `${CLOBBER_PREFIX}svg${context.svgCount}-`
	return svgElement(readSvg(book, file), node.properties.alt ?? '', prefix)
}

/**
 * In the EPUB a missing image would make the package invalid, so it is replaced by its alt text;
 * on the site it stays (and is reported).
 *
 * @param {string} target - Output target
 * @param {Object} node - img element
 * @param {number} position - Index in the parent
 * @param {Object} parent - Parent element
 * @returns {undefined}
 */
function replaceBroken(target, node, position, parent) {
	if (target === 'epub')
		parent.children[position] = { type: 'text', value: node.properties.alt ?? '' }
	return undefined
}

/** Keeps a marker's figure id on the picture, for rehypeFigures (figures.js) to number. */
function markFigure(picture, marker, alt) {
	if (marker.id) picture.data = { ...picture.data, figure: { id: marker.id, caption: alt ?? '' } }
}

/**
 * Inlines the image as SVG when asked to, otherwise records the asset and sets its source.
 *
 * @param {{ target: string, book: Object, context: Object }} options - Plugin options
 * @param {[Object, number, Object]} location - The img element, its index and its parent
 * @param {string} file - Book-relative asset path
 * @returns {Array|undefined} - Visitor instruction
 */
function placeImage({ target, book, context }, [node, position, parent], file) {
	const marker = takeMarker(parent, position) ?? { inline: false }
	const svg = inlineSvg(node, file, marker.inline, { book, context })
	markFigure(svg ?? node, marker, node.properties.alt)
	if (svg) {
		parent.children[position] = svg
		return [SKIP, position + 1]
	}
	context.assets.add(file)
	if (target === 'site') node.properties.src = `/${file}`
	return undefined
}

/**
 * Rehype plugin for images: checks relative sources, inlines SVGs marked `{inline}` (or all
 * SVGs when the page's front matter says `svg: inline`), and rewrites the rest for the target.
 * Referenced asset paths are added to `context.assets`; broken ones to `context.broken`.
 *
 * @param {{ target: 'site'|'epub', index: Object, book: Object, context: Object }} options
 * @returns {Function} - Transformer
 */
export function rehypeImages({ target, index, book, context }) {
	return (tree) => {
		visit(tree, 'element', (node, position, parent) => {
			const file = imageFile(node, index, context)
			if (file === BROKEN) return replaceBroken(target, node, position, parent)
			return file
				? placeImage({ target, book, context }, [node, position, parent], file)
				: undefined
		})
	}
}
