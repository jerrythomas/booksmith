import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { loadFolder } from '../../src/core/loader.js'

const DESIGN_DOCS = path.join('spec', 'fixtures', 'design-docs')

describe('loadFolder', () => {
	let tmp

	beforeEach(() => {
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-loader-'))
	})

	afterEach(() => {
		fs.rmSync(tmp, { recursive: true, force: true })
	})

	describe('a plain design-docs folder', () => {
		it('loads without a book.json and takes the title from the README heading', async () => {
			const book = await loadFolder(DESIGN_DOCS)
			expect(book.metadata.title).toBe('Payments Platform')
		})

		it('includes every Markdown file as content and other files as assets', async () => {
			const book = await loadFolder(DESIGN_DOCS)

			expect(book.contents.map((item) => item.file).sort()).toEqual([
				'01-overview.md',
				'02-architecture/01-data-flow.md',
				'02-architecture/README.md',
				'README.md'
			])
			expect(book.assets).toEqual([
				expect.objectContaining({ file: '02-architecture/diagram.svg', type: 'image/svg+xml' })
			])
		})

		it('strips front matter from content and keeps it as item metadata', async () => {
			const book = await loadFolder(DESIGN_DOCS)
			const dataFlow = book.contents.find((item) => item.file.endsWith('01-data-flow.md'))

			expect(dataFlow.content.startsWith('# Data Flow')).toBe(true)
			expect(dataFlow.owner).toBe('platform-team')
		})
	})

	describe('content titles', () => {
		const titleOf = (book, file) => book.contents.find((item) => item.file === file).title

		it('prefers the front matter title over the heading', async () => {
			const book = await loadFolder(path.join('spec', 'fixtures', 'minimal'))
			// front matter says 'The Beginning'; the heading says 'Beginning'
			expect(titleOf(book, 'contents/03-chapters/03-chapter-1.md')).toBe('The Beginning')
		})

		it('uses the first heading when there is no front matter title', async () => {
			const book = await loadFolder(DESIGN_DOCS)
			expect(titleOf(book, '01-overview.md')).toBe('System Overview')
			expect(titleOf(book, '02-architecture/01-data-flow.md')).toBe('Data Flow')
		})

		it('humanises the file name, without its numeric prefix, as a last resort', async () => {
			fs.writeFileSync(path.join(tmp, '03-chapter-one.md'), 'Text without a heading.\n')
			fs.writeFileSync(path.join(tmp, 'release_notes.md'), 'Also no heading.\n')

			const book = await loadFolder(tmp)

			expect(titleOf(book, '03-chapter-one.md')).toBe('Chapter one')
			expect(titleOf(book, 'release_notes.md')).toBe('Release notes')
		})
	})

	it('lets book.json metadata override the derived defaults', async () => {
		fs.writeFileSync(path.join(tmp, 'README.md'), '# From Heading\n')
		fs.writeFileSync(
			path.join(tmp, 'book.json'),
			JSON.stringify({ metadata: { title: 'From Config', author: 'Ada' } })
		)

		const book = await loadFolder(tmp)

		expect(book.metadata).toEqual(expect.objectContaining({ title: 'From Config', author: 'Ada' }))
	})

	it('falls back to the folder name when there is no README heading', async () => {
		const folder = path.join(tmp, 'team-notes')
		fs.mkdirSync(folder)
		fs.writeFileSync(path.join(folder, 'one.md'), 'No heading here.\n')

		const book = await loadFolder(folder)

		expect(book.metadata.title).toBe('team-notes')
	})

	it('rejects a folder with no Markdown files', async () => {
		fs.writeFileSync(path.join(tmp, 'image.png'), 'x')

		await expect(loadFolder(tmp)).rejects.toThrow(`No markdown files found in ${tmp}`)
	})
})
