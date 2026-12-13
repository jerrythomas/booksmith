import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { loadFolder } from '../../src/core/loader.js'
import { validateBook } from '../../src/core/book.js'

const DESIGN_DOCS = path.join('spec', 'fixtures', 'design-docs')

/**
 * Writes each relative file, with a heading, under a test's temp folder.
 *
 * @param {string} root - Temp folder created by the test
 * @param {string[]} files - Relative file paths
 */
function writeFiles(root, files) {
	for (const file of files) {
		// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- test fixture paths inside a fresh mkdtemp folder
		const target = path.join(root, file)
		fs.mkdirSync(path.dirname(target), { recursive: true })
		fs.writeFileSync(target, `# ${file}\n`)
	}
}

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

	describe('reading order', () => {
		it('puts the landing page first, then numeric prefixes, then natural name order', async () => {
			writeFiles(tmp, [
				'part10.md',
				'part2.md',
				'10-ten.md',
				'2-two.md',
				'README.md',
				'01-intro.md',
				'guide/02-advanced.md',
				'guide/index.md',
				'guide/01-basics.md'
			])

			const book = await loadFolder(tmp)

			expect(book.contents.map((item) => item.file)).toEqual([
				'README.md',
				'01-intro.md',
				'2-two.md',
				'10-ten.md',
				'guide/index.md',
				'guide/01-basics.md',
				'guide/02-advanced.md',
				'part2.md',
				'part10.md'
			])
			expect(book.contents.map((item) => item.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
		})
	})

	describe('ignored files', () => {
		it('skips node_modules, .git, dist, .booksmith and dotfiles', async () => {
			writeFiles(tmp, [
				'keep.md',
				'node_modules/pkg/readme.md',
				'.git/notes.md',
				'dist/out.md',
				'.booksmith/annotations/keep.md',
				'.hidden.md'
			])

			const book = await loadFolder(tmp)

			expect(book.contents.map((item) => item.file)).toEqual(['keep.md'])
		})

		it('honours .booksmithignore patterns (gitignore syntax)', async () => {
			writeFiles(tmp, [
				'keep.md',
				'drafts/wip.md',
				'notes/todo.scratch.md',
				'notes/kept.md',
				'big.psd'
			])
			fs.writeFileSync(path.join(tmp, '.booksmithignore'), 'drafts/\n*.scratch.md\n*.psd\n')

			const book = await loadFolder(tmp)

			expect(book.contents.map((item) => item.file)).toEqual(['keep.md', 'notes/kept.md'])
			expect(book.assets).toEqual([])
		})
	})

	describe('identity', () => {
		it('gives each content item its path without extension as id', async () => {
			const book = await loadFolder(DESIGN_DOCS)

			expect(book.contents.map((item) => item.id)).toEqual([
				'README',
				'01-overview',
				'02-architecture/README',
				'02-architecture/01-data-flow'
			])
		})

		it('produces the same ids on every load', async () => {
			const first = await loadFolder(DESIGN_DOCS)
			const second = await loadFolder(DESIGN_DOCS)

			expect(second.contents.map((item) => item.id)).toEqual(first.contents.map((item) => item.id))
		})

		it('keeps the path id even when front matter declares its own id', async () => {
			fs.writeFileSync(path.join(tmp, 'page.md'), '---\nid: custom\n---\n# Page\n')

			const book = await loadFolder(tmp)

			expect(book.contents[0].id).toBe('page')
		})

		it('records the absolute source folder', async () => {
			const book = await loadFolder(DESIGN_DOCS)
			expect(book.source).toBe(path.resolve(DESIGN_DOCS))
		})
	})

	describe('validation', () => {
		it('reports broken links and missing images as warnings', async () => {
			writeFiles(tmp, ['b.md'])
			fs.writeFileSync(
				path.join(tmp, 'a.md'),
				'# A\n\n[gone](gone.md) [bad heading](b.md#nope) [escape](../../x.md) ![lost](lost.png)\n'
			)

			const result = validateBook(await loadFolder(tmp))

			expect(result.isValid).toBe(true)
			expect(result.warnings).toEqual([
				{
					type: 'link',
					file: 'a.md',
					href: 'gone.md',
					message: 'a.md links to gone.md, which does not exist'
				},
				{
					type: 'link',
					file: 'a.md',
					href: 'b.md#nope',
					message: 'a.md links to b.md#nope, but that heading does not exist'
				},
				{
					type: 'link',
					file: 'a.md',
					href: '../../x.md',
					message: 'a.md links to ../../x.md, which is outside the book'
				},
				{
					type: 'link',
					file: 'a.md',
					href: 'lost.png',
					message: 'a.md links to lost.png, which does not exist'
				}
			])
		})

		it('reports the broken link in the design-docs fixture', async () => {
			const { warnings } = validateBook(await loadFolder(DESIGN_DOCS))
			expect(warnings).toEqual([
				expect.objectContaining({ file: '01-overview.md', href: 'archive.md' })
			])
		})
	})

	it('ignores a cover image that lies outside the book folder', async () => {
		const folder = path.join(tmp, 'book')
		writeFiles(folder, ['README.md'])
		fs.writeFileSync(path.join(tmp, 'outside.png'), 'png')
		fs.writeFileSync(
			path.join(folder, 'book.json'),
			JSON.stringify({ metadata: { title: 'T', cover: '../outside.png' } })
		)

		const book = await loadFolder(folder)

		expect(book.assets).toEqual([])
		expect(validateBook(book).warnings).toContainEqual(
			expect.objectContaining({ type: 'asset', file: '../outside.png' })
		)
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

	it("takes the README's front matter title when it has no heading (a JSON story's page)", async () => {
		fs.writeFileSync(path.join(tmp, 'README.md'), '---\ntitle: A Year at Calder\nemaki: story.json\n---\n')

		const book = await loadFolder(tmp)

		expect(book.metadata.title).toBe('A Year at Calder')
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

describe('pages written by earlier versions', () => {
	it('still load when their front matter is JSON rather than YAML', async () => {
		const { loadFolder } = await import('../../src/core/loader.js')
		const fsm = await import('fs')
		const osm = await import('os')
		const pathm = await import('path')
		const folder = fsm.default.mkdtempSync(
			pathm.default.join(osm.default.tmpdir(), 'booksmith-json-fm-')
		)
		try {
			fsm.default.writeFileSync(
				pathm.default.join(folder, '01-old.md'),
				'---\n{"title": "An old page", "source": "OEBPS/old.xhtml"}\n---\n\n# Heading\n\nBody.\n'
			)

			const book = await loadFolder(folder)

			expect(book.contents[0]).toEqual(
				expect.objectContaining({
					title: 'An old page',
					frontMatter: { title: 'An old page', source: 'OEBPS/old.xhtml' }
				})
			)
			expect(book.contents[0].content.trim()).toBe('# Heading\n\nBody.')
		} finally {
			fsm.default.rmSync(folder, { recursive: true, force: true })
		}
	})
})
