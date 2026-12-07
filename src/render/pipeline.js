import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import remarkFrontmatter from 'remark-frontmatter'
import remarkRehype from 'remark-rehype'
import rehypeRaw from 'rehype-raw'
import rehypeSanitize from 'rehype-sanitize'
import rehypeSlug from 'rehype-slug'
import rehypeStringify from 'rehype-stringify'
import { toString } from 'hast-util-to-string'
import { visit } from 'unist-util-visit'
import { indexBook, rehypeLinks } from './links.js'
import { rehypeImages } from './images.js'
import { SANITIZE_SCHEMA } from './sanitize.js'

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
 * The Markdown → hast processor: parse, sanitise user HTML, then add heading ids, links and
 * images for the target.
 *
 * @param {{ target: string, book: Object, context: Object }} options - Target, book and the
 *   per-render context shared with the plugins
 * @returns {import('unified').Processor} - Processor
 */
function markdownToHast({ target, book, context }) {
	const index = indexBook(book)
	return (
		unified()
			.use(remarkParse)
			.use(remarkFrontmatter)
			.use(remarkGfm)
			// footnote ids stay unprefixed here; the sanitiser applies the single user-content- prefix
			.use(remarkRehype, { allowDangerousHtml: true, clobberPrefix: '' })
			.use(rehypeRaw)
			// sanitise user input before adding our own ids, links and inline SVG (sanitised separately)
			.use(rehypeSanitize, SANITIZE_SCHEMA)
			.use(rehypeSlug)
			.use(rehypeLinks, { target, index, context })
			.use(rehypeImages, { target, index, book, context })
	)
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
	const context = { item: {}, broken: [], assets: new Set(), svgCount: 0 }
	const toHast = markdownToHast({ target, book, context })
	const toHtml = unified().use(rehypeStringify, STRINGIFY[target])

	return {
		render(item) {
			context.item = item
			context.broken = []
			context.assets = new Set()
			context.svgCount = 0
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
