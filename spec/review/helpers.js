import { loadBook } from '../../src/core/io.js'
import { createRenderer } from '../../src/render/pipeline.js'
import { hastSections } from '../../src/review/sections.js'
import { createSelector } from '../../src/review/anchor.js'
import { createRecord, appendRecord } from '../../src/review/store.js'

/**
 * Annotates the first occurrence of `exact` on a page of the book at `folder`, as the page is now.
 *
 * @param {string} folder - Book folder
 * @param {string} content - Page content id
 * @param {string} exact - Text to annotate
 * @param {Object} [fields] - kind, body, author, replacement, thread, now
 * @returns {Promise<Object>} - The stored record
 */
export async function annotate(folder, content, exact, fields = {}) {
	const book = await loadBook(folder)
	const item = book.contents.find((entry) => entry.id === content)
	const renderer = createRenderer({ target: 'site', book, mermaid: { command: null } })
	const section = hastSections(renderer.render(item).hast).find((s) => s.text.includes(exact))
	const start = section.text.indexOf(exact)
	const target = { content, ...createSelector(section, start, start + exact.length), svg: null }
	const record = createRecord({
		kind: 'comment',
		body: 'A comment.',
		author: 'Ada',
		...fields,
		target
	})
	return appendRecord(folder, record)
}

/**
 * Records a status change for an annotation.
 *
 * @param {string} folder - Book folder
 * @param {Object} record - The annotation's creation record
 * @param {string} status - New status
 */
export function setStatus(folder, record, status) {
	appendRecord(
		folder,
		{
			v: 1,
			id: record.id,
			op: 'status',
			status,
			author: 'Ada',
			created: '2026-12-07T15:00:00.000Z'
		},
		record.target.content
	)
}
