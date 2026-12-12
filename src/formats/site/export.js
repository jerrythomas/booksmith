import { createHash } from 'crypto'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { createRenderer } from '../../render/pipeline.js'
import { resolveInside } from '../../utils/paths.js'
import { pageDocument, readingOrder, shellProps } from './page.js'
import { buildSearchIndex } from '../../search/index.js'
import { siteStylesheet } from './styles.js'

const VIEWER = fileURLToPath(new URL('../../assets/viewer/', import.meta.url))
const LANDING_PAGE = /^(readme|index)\.(md|markdown)$/i

/**
 * Loads the prebuilt viewer's server renderer.
 *
 * @returns {Promise<{ renderPage: Function }>} - Server module
 */
function viewerServer() {
	const server = path.join(VIEWER, 'server.js')
	if (!fs.existsSync(server)) {
		throw new Error('The reader viewer is not built: run `bun run build:viewer`')
	}
	return import(server)
}

/**
 * The viewer's on-demand chunks (the live preview's review tools), as paths under the viewer.
 * Their names carry content hashes, so they need no version query.
 *
 * @returns {string[]} - Paths like `chunks/Review-1a2b3c.js`
 */
function viewerChunks() {
	const folder = path.join(VIEWER, 'chunks')
	return fs.existsSync(folder) ? fs.readdirSync(folder).map((file) => `chunks/${file}`) : []
}

/**
 * The viewer's entry script. Its file name carries its content hash (rather than a `?v=` query),
 * because on-demand chunks import it by name: a different URL would load a second copy.
 *
 * @returns {string} - File name like `viewer-1a2b3c.js`
 */
function viewerEntry() {
	const entry = fs.readdirSync(VIEWER).find((file) => /^viewer-[\w-]+\.js$/.test(file))
	if (!entry) throw new Error('The viewer is not built: run bun run build:viewer')
	return entry
}

/** A short content hash, used as a `?v=` version. */
const contentHash = (content) => createHash('sha256').update(content).digest('hex').slice(0, 12)

/**
 * How the viewer's files are versioned: the entry by its hashed name, the stylesheet and theme
 * script by short content hashes appended as `?v=`.
 *
 * @returns {{ script: string, css: string, theme: string }} - Entry name and hashes
 */
function viewerVersions() {
	const hash = (file) => contentHash(fs.readFileSync(path.join(VIEWER, file)))
	return { script: viewerEntry(), css: hash('viewer.css'), theme: hash('theme.js') }
}

/**
 * Output file of a page: a folder's README/index becomes the folder's index.html, any other page
 * `<name>/index.html`.
 *
 * @param {string} file - Book-relative Markdown path
 * @returns {string} - Relative output path
 */
export function pageFile(file) {
	const parts = file.split('/')
	const name = parts.pop()
	const folder = LANDING_PAGE.test(name) ? parts : [...parts, name.replace(/\.(md|markdown)$/i, '')]
	return [...folder, 'index.html'].join('/')
}

/**
 * Writes a file under the output folder, creating parent folders.
 *
 * @param {string} dist - Output folder
 * @param {string} file - Relative path
 * @param {string|Buffer} content - File content
 */
function write(dist, file, content) {
	// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- book-relative paths from the loader, written under the output folder
	const target = path.join(dist, file)
	fs.mkdirSync(path.dirname(target), { recursive: true })
	fs.writeFileSync(target, content)
}

/**
 * Content id of the first page in reading order.
 *
 * @param {Object} book - Book
 * @returns {string|undefined} - Content id
 */
function firstPageId(book) {
	return readingOrder(book.nav ?? [])[0]?.id
}

/**
 * Without a root README, the first page in reading order is also the site's index.html.
 *
 * @param {Object} book - Book
 * @param {string} dist - Output folder
 * @param {Map<string, string>} documents - Page documents by content id
 */
function writeLanding(book, dist, documents) {
	const hasHome = (book.contents ?? []).some((item) => pageFile(item.file) === 'index.html')
	const document = documents.get(firstPageId(book))
	if (!hasHome && document) write(dist, 'index.html', document)
}

/**
 * Writes every page and returns the generated assets (e.g. diagrams) the renderer produced.
 *
 * @param {Object} book - Book
 * @param {string} dist - Output folder
 * @param {Object} options - Export options (`mermaid`)
 * @param {string|null} bookCss - The book's confined stylesheet, if any
 * @returns {Promise<Array<Object>>} - Generated assets
 */
async function writePages(book, dist, options, bookCss) {
	const { renderPage } = await viewerServer()
	const renderer = createRenderer({ target: 'site', book, mermaid: options.mermaid })
	// options.pages limits the rewrite to those content ids (live preview after an edit)
	const contents = (book.contents ?? []).filter(
		(item) => !options.pages || options.pages.has(item.id)
	)
	const versions = { ...viewerVersions(), ...(bookCss ? { book: contentHash(bookCss) } : {}) }
	const generated = new Map()
	const documents = new Map()

	for (const item of contents) {
		const rendered = renderer.render(item)
		rendered.generated.forEach((asset) => generated.set(asset.file, asset))
		const props = { ...shellProps(book, item, rendered), live: Boolean(options.live) }
		const document = pageDocument(props, renderPage(props), {
			language: book.metadata?.language,
			versions
		})
		documents.set(item.id, document)
		write(dist, pageFile(item.file), documents.get(item.id))
	}

	writeLanding(book, dist, documents)
	return [...generated.values()]
}

/**
 * Reads an asset of the book: its in-memory content, or the file in the source folder.
 *
 * @param {Object} book - Book
 * @param {string} file - Book-relative asset path
 * @returns {string|Buffer} - Content
 */
function bookFile(book, file) {
	const asset = (book.assets ?? []).find((candidate) => candidate.file === file)
	return asset?.content ?? fs.readFileSync(resolveInside(book.source, file))
}

/**
 * Copies the book's assets (from memory or the source folder) and the generated ones.
 *
 * @param {Object} book - Book
 * @param {string} dist - Output folder
 * @param {Array<Object>} generated - Generated assets
 */
function writeAssets(book, dist, generated) {
	for (const asset of [...(book.assets ?? []), ...generated]) {
		write(dist, asset.file, asset.content ?? bookFile(book, asset.file))
	}
}

/**
 * Exports a book as a static reading site: one server-rendered page per content item, the
 * book's assets, the navigation data, the search index and the viewer bundle.
 *
 * @param {Object} book - Book (as loaded by loadBook)
 * @param {string} destination - Output folder
 * @param {Object} [options] - `{ mermaid?: Object, live?: boolean, pages?: Set<string>,
 *   onWarning?: Function }`: `live` makes pages connect to the preview's reload events; `pages`
 *   rewrites only those content ids; `onWarning` hears about book stylesheets that were skipped
 * @returns {Promise<string>} - `destination`
 */
export async function exportSite(book, destination, options = {}) {
	const read = (file) => bookFile(book, file).toString()
	const bookCss = siteStylesheet(book, read, options.onWarning)
	const generated = await writePages(book, destination, options, bookCss)
	if (bookCss) write(destination, '_booksmith/book.css', bookCss)
	writeAssets(book, destination, generated)
	write(destination, '_booksmith/nav.json', JSON.stringify(book.nav ?? []))
	write(destination, '_booksmith/search-index.json', buildSearchIndex(book))
	for (const file of [viewerEntry(), 'viewer.css', 'theme.js', ...viewerChunks()]) {
		write(destination, `_booksmith/${file}`, fs.readFileSync(path.join(VIEWER, file)))
	}
	return destination
}
