import fs from 'fs'
import { fromHtml } from 'hast-util-from-html'
import { visit, SKIP } from 'unist-util-visit'
import { targetFile, isRelative, CLOBBER_PREFIX } from './links.js'
import { resolveInside } from '../utils/paths.js'
import { sanitizeNode } from './sanitize.js'

const INLINE_MARKER = '{inline}'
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
function svgElement(markup, label, prefix) {
	const root = fromHtml(markup.replace(XML_PROLOGUE, ''), { fragment: true })
	const svg = root.children.find((node) => node.type === 'element' && node.tagName === 'svg')
	if (!svg) return undefined
	const clean = prefixReferences(sanitizeNode(svg, prefix), prefix)
	clean.properties = { ...clean.properties, role: 'img', ariaLabel: label }
	return clean
}

/**
 * Removes a `{inline}` marker written right after an image, reporting whether it was there.
 *
 * @param {Object} parent - Parent of the image
 * @param {number} index - Position of the image
 * @returns {boolean} - True when the image was marked inline
 */
function takeInlineMarker(parent, index) {
	const next = parent.children[index + 1]
	if (next?.type !== 'text' || !next.value.startsWith(INLINE_MARKER)) return false
	next.value = next.value.slice(INLINE_MARKER.length)
	if (next.value === '') parent.children.splice(index + 1, 1)
	return true
}

/**
 * The book file an image source points at, or undefined after recording why it is broken.
 *
 * @param {string} src - Image source as written
 * @param {Object} index - Result of indexBook
 * @param {Object} context - Render context (`item`, `broken`)
 * @returns {string|undefined} - Book-relative asset path
 */
function checkedSource(src, index, context) {
	const file = targetFile(src, context.item.file ?? '')
	if (file !== null && index.assets.has(file)) return file
	const reason = file === null ? 'outside-book' : 'file-not-found'
	context.broken.push({ from: context.item.id, href: src, reason })
	return undefined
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

/**
 * The inline SVG element to use in place of an image, if it should be inlined.
 *
 * @param {Object} node - img element
 * @param {string} file - Book-relative asset path
 * @param {boolean} marked - Whether the image carried an `{inline}` marker
 * @param {Object} options - `{ book, context }`
 * @returns {Object|undefined} - hast svg element
 */
function inlineSvg(node, file, marked, { book, context }) {
	const wanted = marked || context.item.svg === 'inline'
	if (!wanted || !SVG_FILE.test(file)) return undefined
	context.svgCount += 1
	const prefix = `${CLOBBER_PREFIX}svg${context.svgCount}-`
	return svgElement(readSvg(book, file), node.properties.alt ?? '', prefix)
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
			if (!file) return undefined

			const svg = inlineSvg(node, file, takeInlineMarker(parent, position), { book, context })
			if (svg) {
				parent.children[position] = svg
				return [SKIP, position + 1]
			}
			context.assets.add(file)
			if (target === 'site') node.properties.src = `/${file}`
			return undefined
		})
	}
}
