/**
 * Preview of a changeset: the affected pages rendered as they would be after saving. The draft is
 * laid over a temporary copy of the book, so the real loader and renderer (front matter,
 * navigation, links, the SVG sanitiser) produce exactly what the site would; the book itself is
 * never written.
 */
import fs from 'fs'
import os from 'os'
import path from 'path'
import { loadBook } from '../core/io.js'
import { createRenderer } from '../render/pipeline.js'
import { virtualFiles } from './changeset.js'

const SKIPPED = new Set(['.booksmith', '.git', 'node_modules'])

/** A temporary copy of the book (without its review data or git history). */
function copyBook(root) {
	const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-draft-'))
	fs.cpSync(root, copy, {
		recursive: true,
		filter: (source) => !SKIPPED.has(path.basename(source)) || source === root
	})
	return copy
}

/** Pages to show: those edited, and those whose text mentions an edited asset's file name. */
function affectedPages(book, touched) {
	const assets = touched.filter((file) => !file.endsWith('.md')).map((file) => path.basename(file))
	return book.contents.filter(
		(item) => touched.includes(item.file) || assets.some((asset) => item.content.includes(asset))
	)
}

/**
 * Renders the pages a changeset affects.
 *
 * @param {Object} changeset - Changeset
 * @param {string} root - Book folder
 * @returns {Promise<Record<string, { title: string, html: string, warnings: Array }>>} - Rendered
 *   pages by book-relative path
 */
export async function previewChangeset(changeset, root) {
	const files = virtualFiles(changeset, root)
	const touched = Object.keys(files)
	if (!touched.length) return {}
	const copy = copyBook(root)
	try {
		for (const [file, content] of Object.entries(files)) {
			// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- paths were checked by resolveInRoot when proposed
			const target = path.join(copy, file)
			fs.mkdirSync(path.dirname(target), { recursive: true })
			fs.writeFileSync(target, content)
		}
		const book = await loadBook(copy)
		const renderer = createRenderer({ target: 'site', book, mermaid: { command: null } })
		return Object.fromEntries(
			affectedPages(book, touched).map((item) => {
				const { html, warnings } = renderer.render(item)
				return [item.file, { title: item.title, html, warnings }]
			})
		)
	} finally {
		fs.rmSync(copy, { recursive: true, force: true })
	}
}
