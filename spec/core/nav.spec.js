import { describe, it, expect } from 'vitest'
import path from 'path'
import { loadFolder } from '../../src/core/loader.js'
import { buildNav } from '../../src/core/nav.js'
import { extractHeadings } from '../../src/render/headings.js'

const DESIGN_DOCS = path.join('spec', 'fixtures', 'design-docs')

/** Drops headings from a nav tree so structure can be compared on its own. */
const shape = (nodes) =>
	nodes.map(({ id, title, path: file, children }) => ({
		id,
		title,
		path: file,
		children: shape(children)
	}))

describe('buildNav', () => {
	it('mirrors the folder tree, with a folder README as the section landing page', async () => {
		const book = await loadFolder(DESIGN_DOCS)

		expect(shape(book.nav)).toEqual([
			{ id: 'README', title: 'Payments Platform', path: 'README.md', children: [] },
			{ id: '01-overview', title: 'System Overview', path: '01-overview.md', children: [] },
			{
				id: '02-architecture/README',
				title: 'Architecture',
				path: '02-architecture/README.md',
				children: [
					{
						id: '02-architecture/01-data-flow',
						title: 'Data Flow',
						path: '02-architecture/01-data-flow.md',
						children: []
					}
				]
			}
		])
	})

	it("includes each page's heading outline", async () => {
		const book = await loadFolder(DESIGN_DOCS)
		const dataFlow = book.nav[2].children[0]

		expect(dataFlow.headings).toEqual([
			{ depth: 1, id: 'data-flow', text: 'Data Flow' },
			{ depth: 2, id: 'queues', text: 'Queues' },
			{ depth: 2, id: 'settlement', text: 'Settlement' }
		])
	})

	it('makes a folder without a landing page a section titled after the folder', () => {
		const nav = buildNav({
			contents: [
				{
					id: '02-user-guide/01-start',
					file: '02-user-guide/01-start.md',
					title: 'Start',
					content: '# Start'
				},
				{
					id: '02-user-guide/02-next',
					file: '02-user-guide/02-next.md',
					title: 'Next',
					content: '# Next'
				}
			]
		})

		expect(shape(nav)).toEqual([
			{
				id: '02-user-guide',
				title: 'User guide',
				path: undefined,
				children: [
					{
						id: '02-user-guide/01-start',
						title: 'Start',
						path: '02-user-guide/01-start.md',
						children: []
					},
					{
						id: '02-user-guide/02-next',
						title: 'Next',
						path: '02-user-guide/02-next.md',
						children: []
					}
				]
			}
		])
	})
})

describe('extractHeadings', () => {
	it('gives repeated headings unique ids in document order', () => {
		expect(extractHeadings('## Notes\n\ntext\n\n## Notes\n\n### Notes').map((h) => h.id)).toEqual([
			'notes',
			'notes-1',
			'notes-2'
		])
	})

	it('uses the plain text of headings that contain inline formatting', () => {
		expect(extractHeadings('## The `cache` *layer*')).toEqual([
			{ depth: 2, id: 'the-cache-layer', text: 'The cache layer' }
		])
	})

	it('ignores heading-like lines inside code blocks', () => {
		expect(extractHeadings('```\n# not a heading\n```\n\n## Real')).toEqual([
			{ depth: 2, id: 'real', text: 'Real' }
		])
	})
})
