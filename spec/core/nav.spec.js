import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { loadFolder } from '../../src/core/loader.js'
import { buildNav } from '../../src/core/nav.js'
import { validateBook } from '../../src/core/book.js'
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

describe('SUMMARY.md', () => {
	let tmp

	beforeEach(() => {
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-summary-'))
		fs.writeFileSync(path.join(tmp, 'a.md'), '# Alpha\n')
		fs.writeFileSync(path.join(tmp, 'b.md'), '# Bravo\n')
		fs.writeFileSync(path.join(tmp, 'c.md'), '# Charlie\n')
		fs.writeFileSync(
			path.join(tmp, 'SUMMARY.md'),
			[
				'# Summary',
				'',
				'* [Start here](b.md)',
				'    * [First detail](a.md)',
				'* [Gone](missing.md)',
				''
			].join('\n')
		)
	})

	afterEach(() => {
		fs.rmSync(tmp, { recursive: true, force: true })
	})

	it('defines the nav order and nesting, titled by the link text', async () => {
		const book = await loadFolder(tmp)

		expect(shape(book.nav)).toEqual([
			{
				id: 'b',
				title: 'Start here',
				path: 'b.md',
				children: [{ id: 'a', title: 'First detail', path: 'a.md', children: [] }]
			},
			{
				id: 'other',
				title: 'Other',
				path: undefined,
				children: [{ id: 'c', title: 'Charlie', path: 'c.md', children: [] }]
			}
		])
	})

	it('reorders the contents to match and does not treat SUMMARY.md as a page', async () => {
		const book = await loadFolder(tmp)

		expect(book.contents.map((item) => [item.file, item.order])).toEqual([
			['b.md', 1],
			['a.md', 2],
			['c.md', 3]
		])
	})

	it('warns about unlisted files and links to missing files', async () => {
		const book = await loadFolder(tmp)

		expect(book.warnings).toEqual([
			{
				type: 'nav',
				file: 'missing.md',
				message: 'SUMMARY.md links to missing.md, which does not exist'
			},
			{ type: 'nav', file: 'c.md', message: 'c.md is not listed in SUMMARY.md' }
		])
		expect(validateBook(book).warnings).toEqual(expect.arrayContaining(book.warnings))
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
