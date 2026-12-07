/**
 * EPUB import: an EPUB 2 or 3 package to a booksmith Markdown folder that keeps the book's
 * structure, formatting, assets, internal links and metadata.
 *
 *   readPackage   the archive, read defensively (size caps, no escaping names or hrefs)
 *   parseOpf      manifest, spine and navigation sources
 *   extractTocFromEpub → planOutput   numbered files and folders from the table of contents
 *   splitContent  each entry's slice of the pages, cut at TOC anchors
 *   convertBook   Markdown pages, assets at their own paths, links to files and heading slugs
 *   readMetadata  book.json metadata
 */
import fs from 'fs'
import path from 'path'
import { readPackage } from './package.js'
import { parseOpf } from './manifest.js'
import { extractTocFromEpub } from './navigation.js'
import { planOutput } from './plan.js'
import { splitContent } from './split.js'
import { convertBook } from './convert.js'
import { readMetadata } from './metadata.js'
import { saveBook } from '../../core/io.js'
import { resolveInRoot } from '../../utils/paths.js'

/** The import pipeline (see the module comment). */
function buildBook(source, options) {
	const pkg = readPackage(source, { limits: options.limits })
	const opf = parseOpf(pkg)
	const plan = planOutput(extractTocFromEpub(pkg, opf))
	const segments = splitContent({ pkg, opf, plan })
	const { contents, assets, assetFiles, warnings } = convertBook({ pkg, opf, plan, segments })
	const metadata = {
		title: path.basename(source, path.extname(source)),
		author: 'Unknown',
		language: 'en',
		...readMetadata(opf, assetFiles)
	}
	return { metadata, contents, assets, warnings }
}

/**
 * Imports an EPUB file as a book (nothing is written; see writeImportedBook).
 *
 * @param {string} source - Path of the .epub
 * @param {{ limits?: Object }} [options] - Archive size limits (see package.js LIMITS)
 * @returns {Promise<Object>} - Book: metadata, contents (Markdown pages with front matter),
 *   assets, and warnings about links and images that could not be resolved
 */
export function importEpub(source, options = {}) {
	// failures (unsafe or oversized archives) reject the promise rather than throwing
	return Promise.resolve().then(() => buildBook(source, options))
}

/** Throws unless the folder is missing or empty (or `force` allows writing into it). */
function checkTarget(directory, force) {
	if (force || !fs.existsSync(directory)) return
	if (fs.readdirSync(directory).length) {
		throw new Error(`${directory} is not empty; use --force to import into it anyway`)
	}
}

/** Throws unless every page and asset path stays inside the output folder (symlinks included). */
function checkPaths(book, directory) {
	for (const { file } of [...book.contents, ...book.assets]) resolveInRoot(directory, file)
}

/**
 * Writes an imported book as a folder, refusing a non-empty folder unless `force`, and any path
 * that would leave it.
 *
 * @param {Object} book - From importEpub
 * @param {string} directory - Output folder
 * @param {{ force?: boolean }} [options] - Allow importing into a folder that already has files
 * @returns {Promise<string>} - The folder
 */
export function writeImportedBook(book, directory, { force = false } = {}) {
	// refusals reject the promise rather than throwing
	return Promise.resolve().then(() => {
		checkTarget(directory, force)
		fs.mkdirSync(directory, { recursive: true })
		checkPaths(book, directory)
		return saveBook(
			{ metadata: book.metadata, contents: book.contents, assets: book.assets },
			directory
		)
	})
}
