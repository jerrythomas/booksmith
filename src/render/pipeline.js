import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import remarkFrontmatter from 'remark-frontmatter'
import remarkRehype from 'remark-rehype'
import rehypeSlug from 'rehype-slug'
import rehypeStringify from 'rehype-stringify'
import { toString } from 'hast-util-to-string'
import { visit } from 'unist-util-visit'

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
 * @param {{ target: 'site'|'epub' }} options - Output target
 * @returns {{ render: (item: { content?: string }) => { html: string, hast: Object, headings: Array<Object> } }}
 */
export function createRenderer({ target }) {
	if (!STRINGIFY[target]) throw new Error(`Unknown render target: ${target}`)

	const toHast = unified()
		.use(remarkParse)
		.use(remarkFrontmatter)
		.use(remarkGfm)
		.use(remarkRehype)
		.use(rehypeSlug)
	const toHtml = unified().use(rehypeStringify, STRINGIFY[target])

	return {
		render(item) {
			const hast = toHast.runSync(toHast.parse(item.content ?? ''))
			return { html: toHtml.stringify(hast), hast, headings: headingsOf(hast) }
		}
	}
}
