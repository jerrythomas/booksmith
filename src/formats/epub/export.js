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

/**
 * Renders every content item to its packaged XHTML document with the shared renderer.
 * Pages that contain inline SVG are marked so the manifest can declare it.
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
	const contents = (book.contents ?? []).map((item) => {
		const result = renderer.render(item)
		result.generated.forEach((asset) => generated.set(asset.file, asset))
		return {
			...item,
			file: toXhtmlPath(item.file),
			properties: /<svg[\s>]/.test(result.html) ? 'svg' : undefined,
			content: xhtmlDocument({
				title: item.title,
				language: book.metadata?.language,
				body: result.html,
				styles: styles.map((file) => path.posix.relative(path.posix.dirname(item.file), file))
			})
		}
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
