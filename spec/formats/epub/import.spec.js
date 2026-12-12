import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { importEpub, writeImportedBook } from '../../../src/formats/epub/import.js'
import { loadBook } from '../../../src/core/io.js'
import { buildEpub, page, SCENARIOS } from '../../helpers/epub.js'

describe('importing an EPUB', () => {
	let out

	beforeEach(() => {
		out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-import-')), 'book')
	})

	afterEach(() => fs.rmSync(path.dirname(out), { recursive: true, force: true }))

	const files = (folder) =>
		fs
			.readdirSync(folder, { recursive: true })
			.filter((file) => fs.statSync(path.join(folder, file)).isFile())
			.map((file) => file.split(path.sep).join('/'))
			.sort()

	it('builds the book: TOC layout, Markdown pages, metadata, assets and warnings', async () => {
		const book = await importEpub(SCENARIOS.nestedToc())

		expect(book.metadata).toEqual(
			expect.objectContaining({ title: 'Generated Book', author: 'Test Author', language: 'en' })
		)
		expect(book.contents.map((item) => item.file)).toEqual([
			'01-part-i/README.md',
			'01-part-i/01-chapter-1.md',
			'01-part-i/02-chapter-2.md'
		])
		expect(book.contents[1].content).toBe('# Chapter 1\n\nFirst chapter.\n')
		expect(book.warnings).toEqual([])
	})

	it('writes a folder the booksmith loader reads back', async () => {
		const book = await importEpub(SCENARIOS.duplicateAssets())
		await writeImportedBook(book, out)

		expect(files(out)).toEqual([
			'01-chapter-1.md',
			'assets/images/a/fig.png',
			'assets/images/b/fig.png',
			'book.json'
		])
		const loaded = await loadBook(out)
		expect(loaded.contents.map((item) => item.title)).toEqual(['Chapter 1'])
		expect(fs.readFileSync(path.join(out, '01-chapter-1.md'), 'utf8')).toMatch(
			/^---\ntitle: Chapter 1\nsource: OEBPS\/text\/ch1.xhtml\n---\n\n# Chapter 1/
		)
	})

	it('keeps every asset, the cover included, under assets/', async () => {
		const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47])
		const book = await importEpub(
			buildEpub({
				files: {
					'ch1.xhtml': page('One', '<h1>One</h1><p><img src="Images/map.png" alt="Map"/></p>'),
					'cover.jpeg': PNG,
					'Images/map.png': PNG
				},
				spine: ['ch1.xhtml'],
				toc: [['One', 'ch1.xhtml']],
				cover: 'cover.jpeg'
			})
		)
		await writeImportedBook(book, out)

		expect(files(out)).toEqual([
			'01-one.md',
			'assets/Images/map.png',
			'assets/cover.jpeg',
			'book.json'
		])
		expect(JSON.parse(fs.readFileSync(path.join(out, 'book.json'), 'utf8')).metadata.cover).toBe(
			'assets/cover.jpeg'
		)
		expect(fs.readFileSync(path.join(out, '01-one.md'), 'utf8')).toContain(
			'![Map](assets/Images/map.png)'
		)
	})

	describe('publisher stylesheets', () => {
		const styledBook = () =>
			buildEpub({
				files: {
					'ch1.xhtml': page('One', '<h1>One</h1>'),
					'Styles/main.css': 'p { text-indent: 1em }',
					'Styles/extra.css': 'h1 { color: navy }'
				},
				spine: ['ch1.xhtml'],
				toc: [['One', 'ch1.xhtml']]
			})
		const config = () => JSON.parse(fs.readFileSync(path.join(out, 'book.json'), 'utf8')).config

		it('are listed in config.styles, in manifest order, when asked for', async () => {
			await writeImportedBook(await importEpub(styledBook(), { styles: true }), out)

			expect(config()).toEqual({ styles: ['assets/Styles/main.css', 'assets/Styles/extra.css'] })
		})

		it('are kept but not listed otherwise', async () => {
			await writeImportedBook(await importEpub(styledBook()), out)

			expect(files(out)).toContain('assets/Styles/main.css')
			expect(config()).toBeUndefined()
		})
	})

	it('refuses to write into a folder that already has files, unless forced', async () => {
		fs.mkdirSync(out, { recursive: true })
		fs.writeFileSync(path.join(out, 'notes.md'), '# My notes\n')
		const book = await importEpub(SCENARIOS.nestedToc())

		await expect(writeImportedBook(book, out)).rejects.toThrow(
			`${out} is not empty; use --force to import into it anyway`
		)
		expect(files(out)).toEqual(['notes.md'])

		await writeImportedBook(book, out, { force: true })
		expect(files(out)).toContain('01-part-i/01-chapter-1.md')
		expect(fs.readFileSync(path.join(out, 'notes.md'), 'utf8')).toBe('# My notes\n')
	})

	it('refuses an EPUB whose manifest points outside the archive, writing nothing', async () => {
		const file = buildEpub({
			files: { 'a.xhtml': page('A', '<p>a</p>') },
			spine: ['a.xhtml'],
			raw: {
				'OEBPS/content.opf':
					'<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata/><manifest><item id="x" href="../../evil.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="x"/></spine></package>'
			}
		})

		await expect(importEpub(file)).rejects.toThrow('Unsafe href in EPUB: ../../evil.xhtml')
		expect(fs.existsSync(out)).toBe(false)
	})

	it('refuses an EPUB beyond the size limits before reading it', async () => {
		await expect(importEpub(SCENARIOS.nestedToc(), { limits: { total: 100 } })).rejects.toThrow(
			/too large to import/
		)
	})

	it('never writes outside the output folder, whatever the book says', async () => {
		const book = await importEpub(SCENARIOS.nestedToc())
		book.contents[0].file = '../escaped.md'

		await expect(writeImportedBook(book, out)).rejects.toThrow(
			'../escaped.md is outside the book folder'
		)
		expect(fs.existsSync(path.join(path.dirname(out), 'escaped.md'))).toBe(false)
	})

	it('reports links and images it could not resolve', async () => {
		const file = buildEpub({
			files: {
				'a.xhtml': page(
					'A',
					'<h1>A</h1><p><a href="gone.xhtml">gone</a> <img src="gone.png" alt="G"/></p>'
				)
			},
			spine: ['a.xhtml'],
			toc: [['A', 'a.xhtml']]
		})

		expect((await importEpub(file)).warnings).toEqual([
			'01-a.md links to gone.xhtml, which is not in the book',
			'01-a.md shows gone.png, which is not in the book'
		])
	})
})
