import { v4 as uuid } from '@lukeed/uuid/secure'
import JSZip from 'jszip'
import fs from 'fs'
import path from 'path'
import { getOPF } from './opf.js'
import { generateTOC } from './toc.js'
import { renderXhtml, toXhtmlPath } from './xhtml.js'
import { EPUB_FILES } from '../../constants.js'

/**
 * Converts each Markdown content item into its packaged XHTML document.
 *
 * @param {Array<Object>} contents - Book content items (Markdown)
 * @returns {Array<Object>} - Content items pointing at XHTML files with rendered content
 */
function toXhtmlContents(contents) {
	return contents.map((item) => ({
		...item,
		file: toXhtmlPath(item.file),
		content: renderXhtml(item)
	}))
}

/**
 * Resolves an asset path inside the book source folder, following symlinks, and rejects
 * any path that ends up outside it.
 *
 * @param {string} source - Book source folder
 * @param {string} file - Asset path relative to the source folder
 * @returns {string} - Real absolute path of the asset
 */
function resolveInSource(source, file) {
	const root = fs.realpathSync(source)
	// Containment is enforced just below (and tested); the resolve itself is intentional.
	// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
	const target = fs.realpathSync(path.resolve(root, file))
	const relative = path.relative(root, target)

	if (relative.startsWith('..') || path.isAbsolute(relative)) {
		throw new Error(`Asset ${file} is outside the book folder`)
	}
	return target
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
	return fs.readFileSync(resolveInSource(source, asset.file))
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
 * Fills in package defaults (id, language) and renders the content as XHTML.
 *
 * @param {Object} book - Book object
 * @returns {Object} - Book ready for packaging; the input is not mutated
 */
function packageOf(book) {
	return {
		...book,
		id: book.id ?? uuid(),
		metadata: { language: 'en', ...book.metadata },
		contents: toXhtmlContents(book.contents ?? []),
		assets: book.assets ?? []
	}
}

/**
 * Export a Book to an EPUB file.
 *
 * @param {Object} book - Book object; `book.source` is the folder its assets are read from
 * @param {string} destination - Path of the EPUB file to write
 * @param {Object} [options] - `{ source?: string }`; overrides `book.source`
 * @returns {Promise<string>} - `destination`
 */
export async function exportEpub(book, destination, options = {}) {
	const pkg = packageOf(book)
	const zip = buildArchive({
		opf: getOPF(pkg),
		toc: generateTOC(pkg.contents),
		contents: pkg.contents,
		assets: pkg.assets,
		source: options.source ?? book.source
	})

	fs.mkdirSync(path.dirname(destination), { recursive: true })
	fs.writeFileSync(destination, await zip.generateAsync({ type: 'nodebuffer' }))
	return destination
}
