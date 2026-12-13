import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import remarkFrontmatter from 'remark-frontmatter'
import remarkDirective from 'remark-directive'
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
import { mermaidCommand, rehypeMermaid } from './mermaid.js'
import { remarkFenceMeta, rehypeCharts } from './chart-blocks.js'
import { indexFigures, rehypeFigures, rehypeReferences } from './figures.js'
import { withStories } from './emaki-json.js'
import { isEmaki, remarkEmaki, rehypeEmakiScenes, rehypeEmakiHeadings } from './emaki.js'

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
 * Rehype plugin: gives every <svg> its namespace, which XHTML (EPUB) needs and HTML ignores.
 *
 * @returns {Function} - Transformer
 */
function rehypeSvgNamespace() {
	return (tree) => {
		visit(tree, 'element', (node) => {
			if (node.tagName === 'svg') node.properties.xmlns = 'http://www.w3.org/2000/svg'
		})
	}
}

/**
 * Rehype plugin for the EPUB: table cells' `align` (from Markdown column alignment) is not allowed
 * in EPUB 3 content documents, so it becomes the equivalent `text-align` style.
 *
 * @returns {Function} - Transformer
 */
function rehypeCellAlignment() {
	return (tree) => {
		visit(tree, 'element', (node) => {
			if ((node.tagName !== 'td' && node.tagName !== 'th') || !node.properties.align) return
			node.properties.style = `text-align: ${node.properties.align}`
			delete node.properties.align
		})
	}
}

/**
 * The Markdown → hast processor: parse, sanitise user HTML, then add heading ids, links and
 * images for the target. Emaki pages also parse directives (scenes, layers, choices); other
 * pages never do, so `:::` and `:name` in ordinary prose stay text.
 *
 * @param {{ target: string, book: Object, context: Object, mermaid?: Object, emaki?: boolean }}
 *   options - Target, book, the per-render context shared with the plugins, Mermaid options, and
 *   whether this processor renders emaki pages
 * @returns {import('unified').Processor} - Processor
 */
function markdownToHast({ target, book, context, mermaid, emaki = false }) {
	const index = indexBook(book)
	const figures = indexFigures(book)
	const processor = unified()
		.use(remarkParse)
		.use(remarkFrontmatter)
		.use(remarkGfm)
		.use(remarkFenceMeta, { context })
	if (emaki) processor.use(remarkDirective).use(remarkEmaki, { context })
	return (
		processor
			// footnote ids stay unprefixed here; the sanitiser applies the single user-content- prefix
			.use(remarkRehype, { allowDangerousHtml: true, clobberPrefix: '' })
			.use(rehypeRaw)
			// sanitise user input before adding our own ids, links and inline SVG (sanitised separately)
			.use(rehypeSanitize, SANITIZE_SCHEMA)
			.use(rehypeSvgNamespace)
			.use(target === 'epub' ? rehypeCellAlignment : () => undefined)
			.use(rehypeEmakiScenes, { target, index, context })
			.use(rehypeSlug)
			.use(rehypeEmakiHeadings, { context })
			.use(rehypeLinks, { target, index, context })
			.use(rehypeImages, { target, index, book, context })
			.use(rehypeCharts, { target, index, book, context })
			.use(rehypeMermaid, { target, context, command: mermaidCommand(mermaid?.command) })
			.use(rehypeFigures, { figures })
			.use(rehypeReferences, { target, figures, context })
	)
}

/**
 * Per-render state shared with the plugins.
 *
 * @returns {Object} - Empty render context
 */
function freshContext() {
	return {
		item: {},
		broken: [],
		assets: new Set(),
		svgCount: 0,
		warnings: [],
		generated: new Map(),
		scenes: [],
		fences: { chart: [], mermaid: [] },
		chartCount: 0
	}
}

/** What rendering a page gives: its markup and tree, headings, and what the plugins collected. */
function renderResult(hast, context, toHtml) {
	return {
		html: toHtml.stringify(hast),
		hast,
		headings: headingsOf(hast),
		brokenLinks: context.broken,
		assets: [...context.assets],
		generated: [...context.generated.values()],
		warnings: context.warnings,
		scenes: context.scenes
	}
}

/** The renderer's copy of a page: with its JSON story expanded, when it names one. */
const storyPage = (item, pages) =>
	typeof item.emaki === 'string' ? (pages.get(item.id) ?? item) : item

/** Adds what went wrong with a page's JSON story to the render's warnings and broken links. */
function reportStory(context, story) {
	if (!story) return
	context.warnings.push(...story.warnings)
	context.broken.push(...story.broken)
}

/**
 * Creates the Markdown renderer shared by every output. Targets differ only in how links and
 * assets are mapped and how the result is serialised.
 *
 * @param {{ target: 'site'|'epub', book?: Object, mermaid?: { command?: string[]|null } }} options -
 *   Output target, the book whose pages and assets links may point at, and the Mermaid CLI
 *   (default: `mmdc` on the PATH; `null` disables)
 * @returns {{ render: Function, stringify: Function }} - `render(item)` → `{ html, hast, headings,
 *   brokenLinks, assets, generated, warnings, scenes }`; `stringify(hast)` serialises a (part of
 *   a) rendered tree for the target, as `render` does
 */
export function createRenderer({ target, book: source = {}, mermaid }) {
	if (!STRINGIFY[target]) throw new Error(`Unknown render target: ${target}`)

	// pages with a JSON story (emaki: story.json) carry it as directives in this copy of the book
	const { book, problems } = withStories(source)
	const pages = new Map((book.contents ?? []).map((item) => [item.id, item]))
	// Rendering is synchronous, so per-call state can be shared with the plugins safely.
	const context = freshContext()
	const processors = {}
	// built on first use: most books have no emaki page
	const processor = (emaki) =>
		(processors[emaki] ??= markdownToHast({ target, book, context, mermaid, emaki }))
	const toHtml = unified().use(rehypeStringify, STRINGIFY[target])

	return {
		stringify: (tree) => toHtml.stringify(tree),
		render(original) {
			const item = storyPage(original, pages)
			Object.assign(context, freshContext(), { item })
			reportStory(context, problems.get(item.id))
			const toHast = processor(isEmaki(item))
			return renderResult(toHast.runSync(toHast.parse(item.content ?? '')), context, toHtml)
		}
	}
}
