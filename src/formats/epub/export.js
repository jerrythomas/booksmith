import { v4 as uuid } from '@lukeed/uuid/secure'
import JSZip from 'jszip'
import fs from 'fs'
import path from 'path'
import { getOPF } from './opf.js'
import { generateTOC } from './toc.js'
import { xhtmlDocument, toXhtmlPath } from './xhtml.js'
import { createRenderer } from '../../render/pipeline.js'
import { EPUB_FILES } from '../../constants.js'
import { resolveInside } from '../../utils/paths.js'
import { bookStyles } from '../../core/book.js'
import { isEmaki } from '../../render/emaki.js'
import { splitScenes, retargetLinks } from './scenes.js'
import { EMAKI_STYLE, EMAKI_STYLE_FILE } from './emaki-style.js'

/**
 * The documents one content item is packaged as: one, or one per scene for an emaki story.
 *
 * @param {Object} item - Content item
 * @param {Object} result - Renderer output for it
 * @returns {Array<Object>} - `{ item, result, page, file, scene, tree }`
 */
function documentsOf(item, result) {
	const page = toXhtmlPath(item.file)
	const parts = isEmaki(item)
		? splitScenes(result.hast, page)
		: [{ file: page, scene: null, tree: result.hast }]
	return parts.map((part) => ({ ...part, item, result, page }))
}

/** A document's markup: the renderer's own, unless the tree was split or its links changed. */
const documentHtml = (doc, renderer) =>
	doc.tree === doc.result.hast && !doc.changed ? doc.result.html : renderer.stringify(doc.tree)

/** The title of a document: the page's, with the scene's title for later scenes of a story. */
function documentTitle({ item, result, scene, file, page }) {
	if (file === page) return item.title
	const title = result.scenes.find((entry) => entry.id === scene)?.title ?? scene
	return `${item.title}: ${title}`
}

/**
 * A packaged content item for one document. Later scenes of a story get their own manifest
 * order (`<order>-<scene>`) and a title naming the scene.
 *
 * @param {Object} doc - Document (see documentsOf)
 * @param {Object} options - `{ book, renderer, styles }`
 * @returns {Object} - Content item with XHTML content
 */
function packagedDocument(doc, { book, renderer, styles }) {
	const { item } = doc
	// story pages also link the motion stylesheet (emaki-style.js)
	const linked = isEmaki(item) ? [...styles, EMAKI_STYLE_FILE] : styles
	const html = documentHtml(doc, renderer)
	const title = documentTitle(doc)
	const scene = doc.file === doc.page ? {} : { order: `${item.order}-${doc.scene}`, title }
	return {
		...item,
		...scene,
		file: doc.file,
		properties: /<svg[\s>]/.test(html) ? 'svg' : undefined,
		content: xhtmlDocument({
			title,
			language: book.metadata?.language,
			body: html,
			styles: linked.map((file) => path.posix.relative(path.posix.dirname(item.file), file))
		})
	}
}

/**
 * Renders every content item to its packaged XHTML document(s) with the shared renderer. Emaki
 * stories become one document per scene (see scenes.js). Pages that contain inline SVG are
 * marked so the manifest can declare it.
 *
 * @param {Object} book - Book with `contents`, `assets` and `metadata`
 * @param {Object} options - Export options (`mermaid` is passed to the renderer)
 * @returns {{ contents: Array<Object>, generated: Array<Object> }} - XHTML content items and the
 *   assets the renderer generated (e.g. diagrams)
 */
function renderContents(book, options) {
	const renderer = createRenderer({ target: 'epub', book, mermaid: options.mermaid })
	const generated = new Map()
	const styles = bookStyles(book)
	const documents = (book.contents ?? []).flatMap((item) => {
		const result = renderer.render(item)
		result.generated.forEach((asset) => generated.set(asset.file, asset))
		return documentsOf(item, result)
	})
	retargetLinks(documents)
	const contents = documents.map((doc) => packagedDocument(doc, { book, renderer, styles }))
	if ((book.contents ?? []).some(isEmaki))
		generated.set(EMAKI_STYLE_FILE, {
			file: EMAKI_STYLE_FILE,
			type: 'text/css',
			content: EMAKI_STYLE
		})
	return { contents, generated: [...generated.values()] }
}

/**
 * Reads an asset's bytes, from memory when present, otherwise from the book source folder.
 *
 * @param {Object} asset - Asset with `file` and optional `content`
 * @param {string} source - Book source folder
 * @returns {Buffer|string} - Asset content
 */
function assetContent(asset, source) {
	if (asset.content !== undefined) return asset.content
	if (!source) {
		throw new Error(`Cannot read asset ${asset.file}: the book has no source folder`)
	}
	return fs.readFileSync(resolveInside(source, asset.file))
}

/**
 * Builds the EPUB zip archive. The mimetype entry is stored uncompressed, as OCF requires.
 *
 * @param {Object} pkg - `{ opf, toc, contents, assets, source }`
 * @returns {JSZip} - Populated archive
 */
function buildArchive({ opf, toc, contents, assets, source }) {
	const zip = new JSZip()

	EPUB_FILES.forEach(({ name, content }) => {
		const options = name === 'mimetype' ? { compression: 'STORE' } : {}
		zip.file(name, content, options)
	})
	zip.file('content.opf', opf)
	zip.file('toc.xhtml', toc)
	contents.forEach(({ file, content }) => zip.file(file, content))
	assets.forEach((asset) => zip.file(asset.file, assetContent(asset, source)))

	return zip
}

/**
 * Fills in package defaults (id, language), renders the content as XHTML and adds generated assets.
 *
 * @param {Object} book - Book object
 * @param {Object} options - Export options
 * @returns {Object} - Book ready for packaging; the input is not mutated
 */
function packageOf(book, options) {
	const metadata = { language: 'en', ...book.metadata }
	const { contents, generated } = renderContents({ ...book, metadata }, options)
	return {
		...book,
		id: book.id ?? uuid(),
		metadata,
		contents,
		assets: [...(book.assets ?? []), ...generated]
	}
}

/**
 * Export a Book to an EPUB file.
 *
 * @param {Object} book - Book object; `book.source` is the folder its assets are read from
 * @param {string} destination - Path of the EPUB file to write
 * @param {Object} [options] - `{ source?: string, mermaid?: Object }`; `source` overrides
 *   `book.source`, `mermaid` configures diagram rendering
 * @returns {Promise<string>} - `destination`
 */
export async function exportEpub(book, destination, options = {}) {
	const pkg = packageOf(book, options)
	const zip = buildArchive({
		opf: getOPF(pkg),
		toc: generateTOC(pkg.contents, book.nav),
		contents: pkg.contents,
		assets: pkg.assets,
		source: options.source ?? book.source
	})

	fs.mkdirSync(path.dirname(destination), { recursive: true })
	fs.writeFileSync(destination, await zip.generateAsync({ type: 'nodebuffer' }))
	return destination
}
