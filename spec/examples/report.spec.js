import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { JSDOM } from 'jsdom'
import { loadBook } from '../../src/core/io.js'
import { validateBook } from '../../src/core/book.js'
import { exportBook } from '../../src/formats/index.js'
import { createRenderer } from '../../src/render/pipeline.js'

const REPORT = path.join('examples', 'report')

describe('the sample report (examples/report)', () => {
	let book
	let dist
	const page = (file) =>
		new JSDOM(fs.readFileSync(path.join(dist, file, 'index.html'), 'utf8')).window.document

	beforeAll(async () => {
		book = await loadBook(REPORT)
		dist = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-report-'))
		await exportBook(book, dist, { format: 'site' })
	}, 60_000)

	afterAll(() => fs.rmSync(dist, { recursive: true, force: true }))

	it('validates with no warnings: every chart draws and every reference resolves', () => {
		expect(validateBook(book).warnings).toEqual([])
	})

	it('draws ten charts of different kinds and numbers every figure per chapter', () => {
		const figures = ['01-traffic', '02-operations', '03-outlook'].flatMap((file) =>
			[...page(file).querySelectorAll('article figure[id]')].map((figure) => [
				figure.id,
				figure.querySelector('.figure-label').textContent,
				Boolean(figure.querySelector('svg'))
			])
		)

		expect(figures.filter(([id]) => id.startsWith('fig-'))).toEqual([
			['fig-ships', 'Figure 1.1', true],
			['fig-cargo', 'Figure 1.2', true],
			['fig-passengers', 'Figure 1.3', true],
			['fig-regions', 'Figure 1.4', true],
			['fig-map', 'Figure 2.1', false],
			['fig-berth-time', 'Figure 2.2', true],
			['fig-waits', 'Figure 2.3', true],
			['fig-arrivals', 'Figure 2.4', true],
			['fig-mix', 'Figure 2.5', true],
			['fig-scores', 'Figure 3.1', true],
			['fig-by-quay', 'Figure 3.2', true]
		])
	})

	it('draws visible marks in every chart (no empty plots)', () => {
		const visible = (svg) =>
			[...svg.querySelectorAll('rect, path, circle')].some((mark) => {
				if (mark.tagName === 'rect')
					return Number(mark.getAttribute('width')) > 0 && Number(mark.getAttribute('height')) > 0
				if (mark.tagName === 'circle') return Number(mark.getAttribute('r')) > 0
				return (mark.getAttribute('d') ?? '').length > 10
			})
		const empty = ['01-traffic', '02-operations', '03-outlook'].flatMap((file) =>
			[...page(file).querySelectorAll('figure.chart')]
				.filter((figure) => !visible(figure.querySelector('svg')))
				.map((figure) => figure.id)
		)

		expect(empty).toEqual([])
	})

	it('links every reference to its figure or table, across chapters', () => {
		const links = [...page('03-outlook').querySelectorAll('article p a')].map((a) => [
			a.textContent,
			a.getAttribute('href')
		])

		expect(links).toEqual([
			['Figure 3.1', '#fig-scores'],
			['Figure 3.2', '#fig-by-quay'],
			['Table 3.1', '#tbl-plans'],
			['Figure 1.3', '/01-traffic/#fig-passengers']
		])
		for (const [, href] of links.filter(([, href]) => href.startsWith('/'))) {
			const [route, id] = href.split('#')
			expect(page(route.replaceAll('/', '')).getElementById(id)).not.toBeNull()
		}
	})

	it('renders its ten charts well within the time budget', () => {
		const renderer = createRenderer({ target: 'site', book, mermaid: { command: null } })
		renderer.render(book.contents[1]) // the first chart loads the renderer once
		const started = performance.now()
		book.contents.forEach((item) => renderer.render(item))

		expect((performance.now() - started) / 10).toBeLessThan(200)
	})
})
