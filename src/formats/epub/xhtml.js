import { marked } from 'marked'
import { JSDOM } from 'jsdom'

const MARKDOWN_EXTENSION = /\.(md|markdown)$/i
const RELATIVE_MARKDOWN_LINK = /^(?![a-z][a-z\d+.-]*:|\/\/|#)([^#?]+)\.(md|markdown)(#.*)?$/i

/**
 * Maps a Markdown content path to the path of its packaged XHTML document.
 *
 * @param {string} file - Content path, e.g. `contents/01-preface.md`
 * @returns {string} - XHTML path, e.g. `contents/01-preface.xhtml`
 */
export function toXhtmlPath(file) {
	return file.replace(MARKDOWN_EXTENSION, '.xhtml')
}

/**
 * Points relative links to Markdown files at their XHTML counterparts, keeping any fragment.
 *
 * @param {Document} document - Document whose links are rewritten in place
 */
function rewriteMarkdownLinks(document) {
	document.querySelectorAll('a[href]').forEach((link) => {
		const match = link.getAttribute('href').match(RELATIVE_MARKDOWN_LINK)
		if (match) link.setAttribute('href', `${match[1]}.xhtml${match[3] ?? ''}`)
	})
}

/**
 * Renders a Markdown content item as a standalone, well-formed XHTML document.
 * jsdom parses the rendered HTML without executing scripts; it is re-serialized as XML so
 * void elements such as <img> and <br> are self-closed.
 *
 * Raw HTML inside the Markdown is passed through unsanitized; the M1 render pipeline adds
 * sanitization for every output target.
 *
 * @param {{ title?: string, content?: string }} item - Content item with Markdown body
 * @returns {string} - Serialized XHTML document
 */
export function renderXhtml({ title, content }) {
	const body = marked.parse(content ?? '')
	const { document, XMLSerializer } = new JSDOM(
		`<!DOCTYPE html><html><head><title></title></head><body>${body}</body></html>`
	).window

	document.querySelector('title').textContent = title ?? ''
	rewriteMarkdownLinks(document)

	const markup = new XMLSerializer().serializeToString(document.documentElement)
	return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n${markup}\n`
}
