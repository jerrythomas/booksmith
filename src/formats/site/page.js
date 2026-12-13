import { siteRoute } from '../../render/links.js'
import { isEmaki } from '../../render/emaki.js'
import { bookReading } from './reading.js'

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

/**
 * Escapes text for an HTML text node or attribute.
 *
 * @param {string} text - Text
 * @returns {string} - Escaped text
 */
function escapeHtml(text) {
	return String(text).replace(/[&<>"']/g, (char) => HTML_ESCAPES[char])
}

/**
 * Serialises data for a <script type="application/json"> block so that no content can close the
 * element or start markup: `<` and the JavaScript line separators are written as escapes.
 *
 * @param {unknown} data - JSON-serialisable data
 * @returns {string} - Safe JSON text
 */
export function scriptJson(data) {
	return JSON.stringify(data)
		.replace(/</g, '\\u003c')
		.replace(/\u2028/g, '\\u2028')
		.replace(/\u2029/g, '\\u2029')
}

/**
 * Nav nodes as Rokkit Tree items: every section expanded so the whole table of contents is in the
 * server-rendered HTML (collapsed sections omit their children).
 *
 * @param {Array<Object>} nodes - book.nav nodes
 * @returns {Array<Object>} - Tree items
 */
export function navItems(nodes) {
	return nodes.map((node) => ({
		value: node.id,
		label: node.title,
		href: node.path ? siteRoute(node.path) : undefined,
		expanded: true,
		children: navItems(node.children ?? [])
	}))
}

/**
 * Pages in reading order (depth-first over the nav), each with its route.
 *
 * @param {Array<Object>} nodes - book.nav nodes
 * @returns {Array<{ id: string, title: string, route: string }>} - Pages
 */
export function readingOrder(nodes) {
	return nodes.flatMap((node) => [
		...(node.path ? [{ id: node.id, title: node.title, route: siteRoute(node.path) }] : []),
		...readingOrder(node.children ?? [])
	])
}

/**
 * The nav nodes from the top level down to the page with the given id.
 *
 * @param {Array<Object>} nodes - book.nav nodes
 * @param {string} id - Content id
 * @returns {Array<Object>} - Ancestors then the page's node; empty if not found
 */
function trail(nodes, id) {
	for (const node of nodes) {
		if (node.id === id) return [node]
		const below = trail(node.children ?? [], id)
		if (below.length > 0) return [node, ...below]
	}
	return []
}

/**
 * Breadcrumb from the book's home to the page; the page itself is the last, unlinked crumb.
 *
 * @param {Object} book - Book with metadata and nav
 * @param {{ id: string, title: string, route: string }} page - Current page
 * @returns {Array<{ title: string, href?: string }>} - Crumbs
 */
function breadcrumb(book, page) {
	if (page.route === '/') return []
	const ancestors = trail(book.nav ?? [], page.id).slice(0, -1)
	return [
		{ title: book.metadata?.title ?? '', href: '/' },
		...ancestors.map((node) => ({
			title: node.title,
			href: node.path ? siteRoute(node.path) : undefined
		})),
		{ title: page.title }
	]
}

/**
 * The pages before and after a page in reading order.
 *
 * @param {Array<Object>} nav - book.nav
 * @param {string} id - Content id
 * @returns {{ prev: Object|null, next: Object|null }} - Links (`title`, `href`) or null
 */
function neighbours(nav, id) {
	const pages = readingOrder(nav)
	const index = pages.findIndex((entry) => entry.id === id)
	const link = (entry) => (entry ? { title: entry.title, href: entry.route } : null)
	if (index < 0) return { prev: null, next: null }
	return { prev: link(pages[index - 1]), next: link(pages[index + 1]) }
}

/**
 * For an emaki story, marks the page's layout and returns the scene list, which the Shell lays
 * out on a horizontal track (see viewer/emaki.css); nothing for other pages.
 *
 * @param {Object} item - Content item
 * @param {{ scenes?: Array<Object> }} rendered - Renderer output
 * @param {Object} page - Page props (gains `layout`)
 * @returns {Object} - `{ scenes }` or nothing
 */
function storyProps(item, rendered, page) {
	if (!isEmaki(item)) return {}
	page.layout = 'emaki'
	return { scenes: rendered.scenes }
}

/**
 * Everything the viewer Shell needs for one page.
 *
 * @param {Object} book - Book (metadata, nav)
 * @param {Object} item - Content item
 * @param {{ html: string, headings: Array<Object>, scenes?: Array<Object> }} rendered - Renderer
 *   output for the item
 * @returns {Object} - Shell props
 */
export function shellProps(book, item, rendered) {
	const nav = book.nav ?? []
	const page = { id: item.id, title: item.title, route: siteRoute(item.file), file: item.file }
	return {
		...storyProps(item, rendered, page),
		site: {
			title: book.metadata?.title ?? '',
			home: '/',
			// the book's reading defaults (book.json config.reading), validated
			reading: bookReading(book.config?.reading)
		},
		page,
		html: rendered.html,
		nav: navItems(nav),
		headings: rendered.headings,
		breadcrumb: breadcrumb(book, page),
		...neighbours(nav, item.id)
	}
}

/**
 * A URL with a version query, when a version is known.
 *
 * @param {string} url - Asset URL
 * @param {string} [version] - Content hash
 * @returns {string} - URL
 */
function versioned(url, version) {
	return version ? `${url}?v=${version}` : url
}

/** The viewer's stylesheet, then the book's own (see styles.js) when it has one. */
function stylesheets(versions) {
	const link = (url, version) => `<link rel="stylesheet" href="${versioned(url, version)}">`
	const book = versions.book ? [link('/_booksmith/book.css', versions.book)] : []
	return [link('/_booksmith/viewer.css', versions.css), ...book].join('\n')
}

/** The book's reading defaults for the pre-paint script (see reading.js), when it has any. */
function bookReadingAttribute(site) {
	const reading = site?.reading ?? {}
	return Object.keys(reading).length
		? ` data-book-reading="${escapeHtml(JSON.stringify(reading))}"`
		: ''
}

/** URL of the viewer entry: its hashed file name when known. */
const viewerScript = (versions) => `/_booksmith/${versions.script ?? 'viewer.js'}`

/**
 * A complete HTML document for one page. The hydration data omits the article, which the browser
 * reads back from the rendered page instead of downloading it twice.
 *
 * @param {Object} props - Shell props
 * @param {{ head: string, body: string }} shell - Server-rendered shell
 * @param {{ language?: string, versions?: { script?: string, css?: string, theme?: string,
 *   book?: string } }} [options] - Document language; the viewer entry's (hashed) file name, and
 *   content hashes appended to the other viewer URLs, so browsers never run a stale viewer;
 *   `book` links the book's own stylesheet (see styles.js) after the viewer's
 * @returns {string} - HTML document
 */
export function pageDocument(props, shell, { language = 'en', versions = {} } = {}) {
	const data = { ...props }
	delete data.html
	const title =
		props.page.route === '/' ? props.site.title : `${props.page.title} · ${props.site.title}`
	return `<!doctype html>
<html lang="${escapeHtml(language)}"${bookReadingAttribute(props.site)}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,">
<title>${escapeHtml(title)}</title>
<script src="${versioned('/_booksmith/theme.js', versions.theme)}"></script>
${stylesheets(versions)}
${shell.head}
</head>
<body>
<div id="booksmith">${shell.body}</div>
<script type="application/json" id="booksmith-data">${scriptJson(data)}</script>
<script type="module" src="${escapeHtml(viewerScript(versions))}"></script>
</body>
</html>
`
}
