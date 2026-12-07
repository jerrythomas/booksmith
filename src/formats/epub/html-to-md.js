/**
 * XHTML from an EPUB to GitHub-flavoured Markdown with turndown: headings, emphasis, links,
 * lists, tables, code, block quotes, images and figures, with EPUB footnotes as GFM footnotes.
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

/** A DOM element holding a private copy of the content. */
function rootOf(input) {
	if (typeof input !== 'string') return input.cloneNode(true)
	return new JSDOM(`<!doctype html><body>${input}</body>`).window.document.body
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

/** Kept markup as sanitised HTML. */
function sanitisedHtml(node) {
	return toHtml(sanitizeNode(fromHtml(node.outerHTML, { fragment: true }), ''))
}

/** Rules for kept HTML, footnote references and figure captions. */
const STRUCTURE_RULES = {
	kept: {
		filter: (node) => KEPT.includes(node.nodeName.toLowerCase()),
		replacement: (content, node) => sanitisedHtml(node)
	},
	noterefs: {
		filter: (node) => node.nodeName === 'BOOKSMITH-NOTEREF',
		replacement: (content, node) => `[^${node.getAttribute('data-label')}]`
	},
	figcaptions: {
		filter: 'figcaption',
		replacement: (content) => `\n\n*${content.trim()}*\n\n`
	}
}

/** Rules for links and images, rewriting their targets and dropping unsafe ones. */
const linkRules = ({ link = (href) => href, image = (src) => src } = {}) => ({
	links: {
		filter: (node) => node.nodeName === 'A' && node.getAttribute('href'),
		replacement: (content, node) => {
			const href = node.getAttribute('href')
			return UNSAFE_URL.test(href) ? content : `[${content}](${link(href)})`
		}
	},
	images: {
		filter: 'img',
		replacement: (content, node) => {
			const src = node.getAttribute('src')
			return src && !UNSAFE_URL.test(src)
				? `![${node.getAttribute('alt') ?? ''}](${image(src)})`
				: ''
		}
	}
})

/** A turndown service with the booksmith conventions, rules and rewriting hooks. */
function service(options) {
	const turndown = new TurndownService({
		headingStyle: 'atx',
		emDelimiter: '*',
		strongDelimiter: '**',
		codeBlockStyle: 'fenced',
		bulletListMarker: '-',
		hr: '---'
	})
	turndown.use(gfm)
	turndown.remove(DROPPED)
	for (const [name, rule] of Object.entries({ ...STRUCTURE_RULES, ...linkRules(options) })) {
		turndown.addRule(name, rule)
	}
	return turndown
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
 * @param {{ link?: (href: string) => string, image?: (src: string) => string }} [options] -
 *   Rewrites each link href and image src
 * @returns {string} - Markdown
 */
export function htmlToMarkdown(input, options) {
	const root = rootOf(input)
	const turndown = service(options)
	const notes = extractFootnotes(root)
	const body = turndown.turndown(root).trim()
	return [body, ...notes.map((note) => definition(turndown, note))].filter(Boolean).join('\n\n')
}
