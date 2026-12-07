import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { loadBook } from '../../src/core/io.js'
import { createRenderer } from '../../src/render/pipeline.js'
import { hastSections } from '../../src/review/sections.js'
import { createSelector } from '../../src/review/anchor.js'
import { createRecord, appendRecord, annotationFile } from '../../src/review/store.js'
import { resolveAnnotations } from '../../src/review/resolve.js'

const PAGE = '02-architecture/01-data-flow'

describe("resolving a book's annotations", () => {
	let folder

	/** Annotates `exact` on the data-flow page as it is now. */
	async function annotate(exact, body = 'Cap at 5.') {
		const book = await loadBook(folder)
		const item = book.contents.find((entry) => entry.id === PAGE)
		const renderer = createRenderer({ target: 'site', book, mermaid: { command: null } })
		const section = hastSections(renderer.render(item).hast).find((s) => s.text.includes(exact))
		const start = section.text.indexOf(exact)
		const target = {
			content: PAGE,
			...createSelector(section, start, start + exact.length),
			svg: null
		}
		return appendRecord(folder, createRecord({ target, kind: 'comment', body, author: 'a' }))
	}

	const edit = (file, change) => {
		// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- test edits its own temp copy
		const full = path.join(folder, file)
		fs.writeFileSync(full, change(fs.readFileSync(full, 'utf8')))
	}

	beforeEach(() => {
		folder = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-resolve-'))
		fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), folder, { recursive: true })
	})

	afterEach(() => fs.rmSync(folder, { recursive: true, force: true }))

	it('anchors annotations on the current text', async () => {
		const record = await annotate('retries are unbounded')
		edit('02-architecture/01-data-flow.md', (text) =>
			text.replace('## Queues', 'A new paragraph above.\n\n## Queues')
		)

		const { annotations } = await resolveAnnotations(folder)

		expect(annotations).toHaveLength(1)
		expect(annotations[0]).toEqual(
			expect.objectContaining({
				id: record.id,
				orphaned: false,
				anchor: expect.objectContaining({ heading: 'queues', method: 'exact' })
			})
		)
	})

	it('lists an annotation whose text was deleted as orphaned, with its quote, and keeps it', async () => {
		await annotate('retries are unbounded')
		const file = annotationFile(folder, PAGE)
		const stored = fs.readFileSync(file, 'utf8')
		edit('02-architecture/01-data-flow.md', (text) =>
			text.replace(/^Today retries.*$/m, 'Retries are now capped.')
		)

		const { annotations } = await resolveAnnotations(folder)

		expect(annotations[0]).toEqual(
			expect.objectContaining({ orphaned: true, anchor: null, body: 'Cap at 5.' })
		)
		expect(annotations[0].target.quote.exact).toBe('retries are unbounded')
		expect(fs.readFileSync(file, 'utf8')).toBe(stored)
	})

	it('lists annotations on a page that no longer exists as orphaned', async () => {
		await annotate('retries are unbounded')
		fs.rmSync(path.join(folder, '02-architecture', '01-data-flow.md'))

		const { annotations } = await resolveAnnotations(folder)

		expect(annotations).toEqual([expect.objectContaining({ orphaned: true, anchor: null })])
	})

	it('re-anchors a diagram annotation by its element text, and orphans it when relabelled', async () => {
		const target = {
			content: PAGE,
			heading: 'queues',
			quote: null,
			position: null,
			svg: { label: 'Service flow', source: null, elementId: null, text: 'Ledger Service' }
		}
		appendRecord(
			folder,
			createRecord({ target, kind: 'question', body: 'Is this the v2 ledger?', author: 'a' })
		)

		const before = await resolveAnnotations(folder)
		expect(before.annotations[0]).toEqual(
			expect.objectContaining({
				orphaned: false,
				anchor: {
					heading: 'queues',
					svg: { index: 0, elementId: null, text: 'Ledger Service' },
					method: 'svg-text'
				}
			})
		)

		edit('02-architecture/diagram.svg', (svg) => svg.replace('Ledger Service', 'Ledger'))
		const after = await resolveAnnotations(folder)
		expect(after.annotations[0]).toEqual(expect.objectContaining({ orphaned: true, anchor: null }))
	})

	it('passes on warnings about unreadable records', async () => {
		await annotate('retries are unbounded')
		fs.appendFileSync(annotationFile(folder, PAGE), 'not json\n')

		const { annotations, warnings } = await resolveAnnotations(folder)

		expect(annotations).toHaveLength(1)
		expect(warnings).toHaveLength(1)
	})
})
