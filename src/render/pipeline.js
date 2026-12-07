import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import remarkFrontmatter from 'remark-frontmatter'
import remarkRehype from 'remark-rehype'
import rehypeSlug from 'rehype-slug'
import rehypeStringify from 'rehype-stringify'
import { toString } from 'hast-util-to-string'
import { visit } from 'unist-util-visit'
import { indexBook, rehypeLinks } from './links.js'
import { rehypeImages } from './images.js'

const HEADING = /^h([1-6])$/

/**
 * Serialisation per target. EPUB content documents are XML, so void elements are self-closed.
 */
const STRINGIFY = {
	site: {},
	epub: { closeSelfClosing: true, closeEmptyElements: false }
}

/**
 * Lists the headings of a rendered tree with the ids rehype-slug gave them.
 *
 * @param {Object} tree - hast root
 * @returns {Array<{ depth: number, id: string, text: string }>} - Headings in document order
 */
function headingsOf(tree) {
	const headings = []
	visit(tree, 'element', (node) => {
		const match = node.tagName.match(HEADING)
		if (match)
			headings.push({ depth: Number(match[1]), id: node.properties.id, text: toString(node) })
	})
	return headings
}

/**
 * Creates the Markdown renderer shared by every output. Targets differ only in how links and
 * assets are mapped and how the result is serialised.
 *
 * @param {{ target: 'site'|'epub', book?: Object }} options - Output target, and the book whose
 *   pages and assets links may point at
 * @returns {{ render: Function }} - `render(item)` → `{ html, hast, headings, brokenLinks, assets }`
 */
export function createRenderer({ target, book = {} }) {
	if (!STRINGIFY[target]) throw new Error(`Unknown render target: ${target}`)

	// Rendering is synchronous, so per-call state can be shared with the plugins safely.
	const index = indexBook(book)
	const context = { item: {}, broken: [], assets: new Set() }
	const toHast = unified()
		.use(remarkParse)
		.use(remarkFrontmatter)
		.use(remarkGfm)
		.use(remarkRehype)
		.use(rehypeSlug)
		.use(rehypeLinks, { target, index, context })
		.use(rehypeImages, { target, index, book, context })
	const toHtml = unified().use(rehypeStringify, STRINGIFY[target])

	return {
		render(item) {
			context.item = item
			context.broken = []
			context.assets = new Set()
			const hast = toHast.runSync(toHast.parse(item.content ?? ''))
			return {
				html: toHtml.stringify(hast),
				hast,
				headings: headingsOf(hast),
				brokenLinks: context.broken,
				assets: [...context.assets]
			}
		}
	}
}
