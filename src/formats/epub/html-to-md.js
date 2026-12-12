/**
 * XHTML from an EPUB to GitHub-flavoured Markdown with turndown: headings, emphasis, links,
 * lists, tables, code, block quotes, images and figures, with EPUB footnotes as GFM footnotes.
 * Publisher markup is normalised first (emphasis by class or style, runs of line breaks).
 * Markup with no Markdown equivalent is kept as HTML, passed through the M1 sanitiser; scripts,
 * styles and embedded documents are dropped. Links and images can be rewritten as they are
 * converted (to the imported file layout).
 */
import TurndownService from 'turndown'
import { gfm } from 'turndown-plugin-gfm'
import { JSDOM } from 'jsdom'
import { fromHtml } from 'hast-util-from-html'
import { toHtml } from 'hast-util-to-html'
import { sanitizeNode } from '../../render/sanitize.js'

/** Elements with no Markdown equivalent, kept as sanitised HTML. */
const KEPT = [
	'sub',
	'sup',
	'dl',
	'kbd',
	'mark',
	'abbr',
	'small',
	'u',
	'math',
	'svg',
	'video',
	'audio',
	'details',
	'ruby'
]
/** Elements whose content never belongs in a page. */
const DROPPED = [
	'script',
	'style',
	'noscript',
	'template',
	'iframe',
	'object',
	'embed',
	'link',
	'meta',
	'head',
	'title'
]
const UNSAFE_URL = /^\s*(javascript|vbscript|data):/i
const NOTE_TYPES = ['footnote', 'endnote', 'rearnote']
const NOTE_ROLES = ['doc-footnote', 'doc-endnote']

/**
 * A private copy of the content in an HTML document. Elements from XHTML (XML) documents are
 * re-parsed as HTML: turndown recognises block elements by their upper-case HTML names.
 */
function rootOf(input) {
	const html = typeof input === 'string' ? input : input.innerHTML
	return new JSDOM(`<!doctype html><body>${html}</body>`).window.document.body
}

const epubTypes = (element) => (element.getAttribute('epub:type') ?? '').split(/\s+/)
const isNote = (element) =>
	NOTE_TYPES.some((type) => epubTypes(element).includes(type)) ||
	NOTE_ROLES.includes(element.getAttribute('role'))
const isNoteref = (element) =>
	element.localName === 'a' &&
	(epubTypes(element).includes('noteref') || element.getAttribute('role') === 'doc-noteref')

/** A footnote label GFM accepts. */
const label = (id) => id.replace(/[^\w-]/g, '-')

/** A hook called once per element: turndown converts kept markup's children before keeping it. */
function once(hook) {
	const seen = new WeakMap()
	return (value, node) => {
		if (!node) return hook(value, node)
		if (!seen.has(node)) seen.set(node, hook(value, node))
		return seen.get(node)
	}
}

/** The link and image hooks, defaulting to leaving targets as they are. */
const hooksOf = ({ link = (href) => href, image = (src) => src } = {}) => ({
	link: once(link),
	image: once(image)
})

/** An element and its descendants that carry a link or an image. */
const targetsIn = (root) =>
	[root, ...root.querySelectorAll('a[href], img[src]')].filter((el) =>
		el.matches('a[href], img[src]')
	)

/** Rewrites one copied link or image through the hooks, given the original (for its page). */
function retarget(copy, original, { link, image }) {
	const name = copy.localName === 'a' ? 'href' : 'src'
	const value = copy.getAttribute(name)
	if (UNSAFE_URL.test(value)) return // the sanitiser drops it
	copy.setAttribute(name, name === 'href' ? link(value, original) : image(value, original))
}

/** Kept markup as sanitised HTML, its links and images rewritten like the Markdown ones. */
function keptHtml(node, hooks) {
	const copy = node.cloneNode(true)
	const originals = targetsIn(node)
	targetsIn(copy).forEach((element, i) => retarget(element, originals[i], hooks))
	return toHtml(sanitizeNode(fromHtml(copy.outerHTML, { fragment: true }), ''))
}

/** Rules for kept HTML, footnote references and figure captions. */
const structureRules = (hooks) => ({
	kept: {
		filter: (node) => KEPT.includes(node.nodeName.toLowerCase()),
		replacement: (content, node) => keptHtml(node, hooks)
	},
	noterefs: {
		filter: (node) => node.nodeName === 'BOOKSMITH-NOTEREF',
		replacement: (content, node) => `[^${node.getAttribute('data-label')}]`
	},
	figcaptions: {
		filter: 'figcaption',
		replacement: (content) => `\n\n*${content.trim()}*\n\n`
	}
})

/** Rules for links and images, rewriting their targets and dropping unsafe ones. */
const linkRules = ({ link, image }) => ({
	links: {
		filter: (node) => node.nodeName === 'A' && node.getAttribute('href'),
		replacement: (content, node) => {
			const href = node.getAttribute('href')
			return UNSAFE_URL.test(href) ? content : `[${content}](${link(href, node)})`
		}
	},
	images: {
		filter: 'img',
		replacement: (content, node) => {
			const src = node.getAttribute('src')
			return src && !UNSAFE_URL.test(src)
				? `![${node.getAttribute('alt') ?? ''}](${image(src, node)})`
				: ''
		}
	}
})

/** A turndown service with the booksmith conventions, rules and rewriting hooks. */
function service(options) {
	const hooks = hooksOf(options)
	const turndown = new TurndownService({
		// what turndown keeps as HTML (tables the GFM plugin cannot convert) is sanitised and rewritten
		keepReplacement: (content, node) =>
			node.isBlock ? `\n\n${keptHtml(node, hooks)}\n\n` : keptHtml(node, hooks),
		headingStyle: 'atx',
		emDelimiter: '*',
		strongDelimiter: '**',
		codeBlockStyle: 'fenced',
		bulletListMarker: '-',
		hr: '---'
	})
	turndown.use(gfm)
	turndown.remove(DROPPED)
	for (const [name, rule] of Object.entries({ ...structureRules(hooks), ...linkRules(hooks) })) {
		turndown.addRule(name, rule)
	}
	return turndown
}

const ITALIC = /^(i|it|italic|italics|em|emph|emphasis)$/i
const BOLD = /^(b|bold|strong)$/i
const ITALIC_STYLE = /font-style\s*:\s*italic/i
const BOLD_STYLE = /font-weight\s*:\s*(bold|[6-9]00)/i

const EMPHASIS = [
	['em', ITALIC, ITALIC_STYLE],
	['strong', BOLD, BOLD_STYLE]
]

/** The emphasis a publisher's span means by its class or inline style, if any. */
function emphasisOf(span) {
	const classes = [...span.classList]
	const style = span.getAttribute('style') ?? ''
	const means = ([, name, css]) => classes.some((value) => name.test(value)) || css.test(style)
	return EMPHASIS.find(means)?.[0] ?? null
}

/** The next sibling that is not whitespace-only text. */
function nextMeaningful(node) {
	let next = node.nextSibling
	while (next && next.nodeType === 3 && !next.data.trim()) next = next.nextSibling
	return next
}

/** Replaces spans that mean emphasis with <em> or <strong>. */
function emphasise(root) {
	for (const span of [...root.querySelectorAll('span')]) {
		const tag = emphasisOf(span)
		if (!tag) continue
		const element = root.ownerDocument.createElement(tag)
		element.append(...span.childNodes)
		span.replaceWith(element)
	}
}

const isBreak = (node) => node?.nodeName.toLowerCase() === 'br'

/** Collapses runs of line breaks to one. */
function collapseBreaks(root) {
	for (const br of root.querySelectorAll('br')) {
		while (br.isConnected && isBreak(nextMeaningful(br))) nextMeaningful(br).remove()
	}
}

/**
 * Normalises publisher markup: spans that mean emphasis by class or inline style become <em> or
 * <strong>, and runs of line breaks collapse to one.
 *
 * @param {Element} root - Content (changed in place)
 */
function normalise(root) {
	emphasise(root)
	collapseBreaks(root)
}

/**
 * Takes the footnotes out of the content and marks their references, returning the notes.
 *
 * @param {Element} root - Content (changed in place)
 * @returns {Array<{ label: string, element: Element }>} - Notes in document order
 */
function extractFootnotes(root) {
	const notes = [...root.querySelectorAll('*')].filter((element) => element.id && isNote(element))
	const ids = new Set(notes.map((note) => note.id))
	for (const ref of [...root.querySelectorAll('a')].filter(isNoteref)) {
		const id = (ref.getAttribute('href') ?? '').split('#')[1]
		if (!ids.has(id)) continue
		const marker = root.ownerDocument.createElement('booksmith-noteref')
		marker.setAttribute('data-label', label(id))
		// text keeps turndown from discarding the marker as an empty element
		marker.textContent = label(id)
		ref.replaceWith(marker)
	}
	notes.forEach((note) => note.remove())
	return notes.map((note) => ({ label: label(note.id), element: note }))
}

/** A footnote definition; later paragraphs are indented, as GFM continues a footnote. */
function definition(turndown, { label: name, element }) {
	const text = turndown.turndown(element).trim().replace(/\n\n/g, '\n\n    ')
	return `[^${name}]: ${text}`
}

/**
 * Converts XHTML content to Markdown.
 *
 * @param {string|Element} input - HTML, or a DOM element whose content to convert (not changed)
 * @param {{ link?: (href: string, node: Element) => string, image?: (src: string, node: Element)
 *   => string }} [options] - Rewrites each link href and image src (the node shows where it is)
 * @returns {string} - Markdown
 */
export function htmlToMarkdown(input, options) {
	const root = rootOf(input)
	const turndown = service(options)
	normalise(root)
	const notes = extractFootnotes(root)
	const body = turndown.turndown(root).trim()
	return [body, ...notes.map((note) => definition(turndown, note))].filter(Boolean).join('\n\n')
}
