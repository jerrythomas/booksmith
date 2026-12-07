/**
 * XHTML from an EPUB to GitHub-flavoured Markdown with turndown: headings, emphasis, links,
 * lists, tables, code, block quotes and images. Links and images can be rewritten as they are
 * converted (to the imported file layout).
 */
import TurndownService from 'turndown'
import { gfm } from 'turndown-plugin-gfm'
import { JSDOM } from 'jsdom'

/** A DOM element holding the content: the given element, or the body of parsed HTML. */
function rootOf(input) {
	if (typeof input !== 'string') return input
	return new JSDOM(`<!doctype html><body>${input}</body>`).window.document.body
}

/** A turndown service with the booksmith conventions and the rewriting hooks. */
function service({ link = (href) => href, image = (src) => src } = {}) {
	const turndown = new TurndownService({
		headingStyle: 'atx',
		emDelimiter: '*',
		strongDelimiter: '**',
		codeBlockStyle: 'fenced',
		bulletListMarker: '-',
		hr: '---'
	})
	turndown.use(gfm)
	turndown.addRule('links', {
		filter: (node) => node.nodeName === 'A' && node.getAttribute('href'),
		replacement: (content, node) => `[${content}](${link(node.getAttribute('href'))})`
	})
	turndown.addRule('images', {
		filter: 'img',
		replacement: (content, node) => {
			const src = node.getAttribute('src')
			return src ? `![${node.getAttribute('alt') ?? ''}](${image(src)})` : ''
		}
	})
	return turndown
}

/**
 * Converts XHTML content to Markdown.
 *
 * @param {string|Element} input - HTML, or a DOM element whose content to convert
 * @param {{ link?: (href: string) => string, image?: (src: string) => string }} [options] -
 *   Rewrites each link href and image src
 * @returns {string} - Markdown
 */
export function htmlToMarkdown(input, options) {
	return service(options).turndown(rootOf(input)).trim()
}
