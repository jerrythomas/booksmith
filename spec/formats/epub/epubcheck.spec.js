import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { loadBook } from '../../../src/core/io.js'
import { validateBook } from '../../../src/core/book.js'
import { exportEpub } from '../../../src/formats/epub/export.js'
import { ensureEpubcheck, runEpubcheck } from '../../../scripts/epubcheck.js'

const MINIMAL = path.join('spec', 'fixtures', 'minimal')
const DESIGN_DOCS = path.join('spec', 'fixtures', 'design-docs')
const EMAKI_STORY = path.join('spec', 'fixtures', 'emaki-story')
const EMAKI_EXAMPLE = path.join('examples', 'emaki-story')
const CHARTS = path.join('spec', 'fixtures', 'charts')
const REPORT = path.join('examples', 'report')
const DATA_STORY = path.join('examples', 'data-story')

describe('exported EPUBs pass epubcheck', () => {
	let tmp

	beforeAll(async () => {
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-epubcheck-'))
		await ensureEpubcheck()
	}, 120_000)

	afterAll(() => {
		fs.rmSync(tmp, { recursive: true, force: true })
	})

	it('reports no errors for the minimal fixture', async () => {
		const book = await loadBook(MINIMAL)
		const report = await runEpubcheck(await exportEpub(book, path.join(tmp, 'minimal.epub')))

		expect(report.errors).toEqual([])
	}, 60_000)

	it('reports no errors for a nested design-docs folder with inline SVG and a broken link', async () => {
		const book = await loadBook(DESIGN_DOCS)
		const report = await runEpubcheck(await exportEpub(book, path.join(tmp, 'design-docs.epub')))

		expect(report.errors).toEqual([])
	}, 60_000)

	it('reports no errors for an emaki story split into one page per scene', async () => {
		const book = await loadBook(EMAKI_STORY)
		const report = await runEpubcheck(await exportEpub(book, path.join(tmp, 'emaki.epub')))

		expect(report.errors).toEqual([])
	}, 60_000)

	it('reports no errors for the sample story in examples/', async () => {
		const book = await loadBook(EMAKI_EXAMPLE)
		const report = await runEpubcheck(await exportEpub(book, path.join(tmp, 'example.epub')))

		expect(report.errors).toEqual([])
		expect(report.warnings ?? []).toEqual([])
	}, 60_000)

	it('reports no errors for a report with charts, figures, tables and references', async () => {
		const book = await loadBook(CHARTS)
		const report = await runEpubcheck(await exportEpub(book, path.join(tmp, 'charts.epub')))

		expect(report.errors).toEqual([])
	}, 60_000)

	it('reports no errors for the sample report with ten charts', async () => {
		const book = await loadBook(REPORT)
		const report = await runEpubcheck(await exportEpub(book, path.join(tmp, 'report.epub')))

		expect(report.errors).toEqual([])
	}, 60_000)

	it('reports no errors for the JSON data story with chart scenes and motion', async () => {
		const book = await loadBook(DATA_STORY)
		const report = await runEpubcheck(await exportEpub(book, path.join(tmp, 'data-story.epub')))

		expect(report.errors).toEqual([])
	}, 60_000)

	it("builds this repository's own docs/ folder: no broken links, no epubcheck errors", async () => {
		const book = await loadBook('docs')
		const links = validateBook(book).warnings.filter((warning) => warning.type === 'link')
		const report = await runEpubcheck(await exportEpub(book, path.join(tmp, 'docs.epub')))

		expect(links).toEqual([])
		expect(report.errors).toEqual([])
	}, 60_000)
})
