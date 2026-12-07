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
