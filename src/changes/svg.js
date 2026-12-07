/**
 * Unsafe SVG: what a changeset may never write into a diagram. Diagrams are checked rather than
 * rewritten, so an edit never changes anything in a file beyond the edit itself: scripts, event
 * handlers, javascript:/data:text/html links and embedded documents are refused instead.
 */
import { fromHtml } from 'hast-util-from-html'
import { visit } from 'unist-util-visit'

const UNSAFE_ELEMENTS = new Set(['script', 'foreignobject', 'iframe', 'object', 'embed'])
/** Properties holding URLs: href, xlink:href (xLinkHref) and src. */
const isLink = (key) => /href$/i.test(key) || key === 'src'
const UNSAFE_URLS = [
	[/^javascript:/, 'a javascript: link'],
	[/^data:text\/html/, 'a data:text/html link']
]

/** What a link value would do, ignoring the spaces, control characters and case browsers ignore. */
function unsafeUrl(value) {
	const url = [...String(value)]
		.filter((char) => char.charCodeAt(0) > 32)
		.join('')
		.toLowerCase()
	return UNSAFE_URLS.find(([pattern]) => pattern.test(url))?.[1]
}

/** Why one attribute is unsafe, if it is. */
function propertyReason(key, value) {
	if (/^on/i.test(key)) return `an ${key.toLowerCase()} attribute`
	return isLink(key) ? unsafeUrl(value) : undefined
}

/** The reasons one element is unsafe. */
function elementReasons(node) {
	const element = UNSAFE_ELEMENTS.has(node.tagName.toLowerCase())
		? [`a <${node.tagName}> element`]
		: []
	const properties = Object.entries(node.properties ?? {}).map(([key, value]) =>
		propertyReason(key, value)
	)
	return [...element, ...properties.filter(Boolean)]
}

/**
 * Why an SVG would be unsafe to write, if it would.
 *
 * @param {string} markup - SVG text
 * @returns {string[]} - Reasons, empty when it is safe
 */
export function unsafeSvg(markup) {
	const reasons = []
	visit(fromHtml(markup, { fragment: true }), 'element', (node) => {
		reasons.push(...elementReasons(node))
	})
	return [...new Set(reasons)]
}

/** An SVG that would be unsafe to write. */
export class UnsafeSvgError extends Error {
	constructor(message) {
		super(message)
		this.name = 'UnsafeSvgError'
	}
}

/**
 * Throws, with what to fix, when an SVG file's new text would be unsafe.
 *
 * @param {string} file - Book-relative path
 * @param {string|null} text - The file's new text
 */
export function checkSvg(file, text) {
	if (!/\.svg$/i.test(file) || text === null) return
	const reasons = unsafeSvg(text)
	if (reasons.length) {
		throw new UnsafeSvgError(
			`${file} would contain ${reasons.join(', ')}; SVG diagrams may not have scripts, event handlers or embedded documents`
		)
	}
}
