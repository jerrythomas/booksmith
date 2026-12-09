import { describe, it, expect, beforeAll } from 'vitest'
import path from 'path'
import { loadBook } from '../../src/core/io.js'
import { searchDocuments } from '../../src/search/documents.js'

const DESIGN_DOCS = path.join('spec', 'fixtures', 'design-docs')

describe('search documents', () => {
	let documents
	const find = (id) => documents.find((doc) => doc.id === id)

	beforeAll(async () => {
		documents = searchDocuments(await loadBook(DESIGN_DOCS))
	})

	it('creates one document per heading section, addressed by page id and heading id', () => {
		expect(documents.map((doc) => doc.id)).toEqual([
			'README#payments-platform',
			'01-overview#system-overview',
			'01-overview#goals',
			'01-overview#non-goals',
			'02-architecture/README#architecture',
			'02-architecture/01-data-flow#data-flow',
			'02-architecture/01-data-flow#queues',
			'02-architecture/01-data-flow#settlement'
		])
	})

	it('records where a hit leads and what it is called', () => {
		expect(find('02-architecture/01-data-flow#queues')).toEqual(
			expect.objectContaining({
				route: '/02-architecture/01-data-flow/#queues',
				page: 'Data Flow',
				section: 'Queues'
			})
		)
	})

	it("keeps each section's own body text", () => {
		const queues = find('02-architecture/01-data-flow#queues')

		expect(queues.text).toContain('retries are unbounded')
		expect(queues.text).not.toContain('exactly-once')
		expect(find('02-architecture/01-data-flow#settlement').text).toContain('exactly-once')
	})

	it('indexes the text inside inline SVG diagrams separately', () => {
		const queues = find('02-architecture/01-data-flow#queues')

		expect(queues.svgText).toContain('Ledger Service')
		expect(queues.text).not.toContain('Ledger Service')
	})

	it('gives text before the first heading to a section named after the page', () => {
		const book = {
			contents: [
				{
					id: 'intro',
					file: 'intro.md',
					title: 'Intro',
					content: 'Lead paragraph.\n\n## Later\n\nMore.'
				}
			]
		}

		expect(searchDocuments(book)).toEqual([
			expect.objectContaining({
				id: 'intro',
				route: '/intro/',
				section: 'Intro',
				text: 'Lead paragraph.'
			}),
			expect.objectContaining({
				id: 'intro#later',
				route: '/intro/#later',
				section: 'Later',
				text: 'More.'
			})
		])
	})
})
