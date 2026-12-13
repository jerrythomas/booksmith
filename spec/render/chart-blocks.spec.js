import { describe, it, expect } from 'vitest'
import { JSDOM } from 'jsdom'
import { createRenderer } from '../../src/render/pipeline.js'
import { parseCsv } from '../../src/render/chart-blocks.js'

const CSV = 'month,sales,region\nJan,120,"North, upper"\nFeb,150,South\nMar,90,South\n'
const JSON_ROWS = JSON.stringify([
	{ month: 'Apr', sales: 80 },
	{ month: 'May', sales: 110 }
])

const fence = (body, meta = '') => `\`\`\`chart${meta ? ` ${meta}` : ''}\n${body}\n\`\`\``
const bars = (spec) => JSON.stringify({ x: 'month', y: 'sales', geoms: [{ type: 'bar' }], ...spec })

/** Renders one page of a small book holding the data files. */
function render(content, { target = 'site', file = 'reports/q1.md' } = {}) {
	const item = { id: 'q1', file, content }
	const book = {
		contents: [item],
		assets: [
			{ file: 'data/sales.csv', content: CSV },
			{ file: 'data/spring.json', content: JSON_ROWS }
		]
	}
	return createRenderer({ target, book, mermaid: { command: null } }).render(item)
}

const dom = (html) => new JSDOM(`<body>${html}</body>`).window.document
const barCount = (figure) =>
	[...figure.querySelectorAll('svg rect[fill]')].filter(
		(rect) => Number(rect.getAttribute('height')) > 0
	).length

describe('chart blocks', () => {
	it('become a figure with the chart drawn as inline SVG and its caption', () => {
		const data = [
			{ month: 'Jan', sales: 1 },
			{ month: 'Feb', sales: 2 }
		]
		const result = render(fence(bars({ data, caption: 'Monthly sales' })))
		const figure = dom(result.html).querySelector('figure.chart')

		expect(barCount(figure)).toBe(2)
		expect(figure.querySelector('figcaption').textContent.trim()).toBe('Monthly sales')
		expect(result.warnings).toEqual([])
	})

	it('read their rows from a CSV file of the book, quoted fields and numbers included', () => {
		const result = render(fence(bars({ data: '../data/sales.csv', x: 'region' })))
		const figure = dom(result.html).querySelector('figure.chart')
		const labels = [...figure.querySelectorAll('svg text')].map((text) => text.textContent)

		// one bar per row (the chart does not combine rows)
		expect(barCount(figure)).toBe(3)
		expect(labels).toContain('North, upper')
		expect(result.brokenLinks).toEqual([])
	})

	it('read their rows from a JSON file of the book', () => {
		const figure = dom(render(fence(bars({ data: '../data/spring.json' }))).html).querySelector(
			'figure.chart'
		)

		expect(barCount(figure)).toBe(2)
	})

	it('take a caption from the fence when the JSON has none', () => {
		const html = render(fence(bars({ data: '../data/spring.json' }), '{caption="Spring"}')).html

		expect(dom(html).querySelector('figure.chart figcaption').textContent.trim()).toBe('Spring')
	})

	it('that do not parse fall back to their caption, with a warning', () => {
		const result = render(fence('{ "x": "month", ', '{caption="Broken"}'))
		const figure = dom(result.html).querySelector('figure.chart')

		expect(figure.querySelector('svg')).toBeNull()
		expect(figure.querySelector('figcaption').textContent.trim()).toBe('Broken')
		expect(result.warnings).toEqual([
			expect.objectContaining({
				type: 'render',
				from: 'q1',
				message: expect.stringMatching(/JSON/)
			})
		])
	})

	it('naming a missing data file report it as a broken link and show their caption', () => {
		const result = render(fence(bars({ data: '../data/missing.csv', caption: 'Lost' })))

		expect(result.brokenLinks).toEqual([
			{ from: 'q1', href: '../data/missing.csv', reason: 'file-not-found' }
		])
		expect(dom(result.html).querySelector('figure.chart figcaption').textContent.trim()).toBe(
			'Lost'
		)
	})

	it('that cannot be drawn show their data as a table, with a warning', () => {
		const result = render(fence(bars({ data: '../data/spring.json', geoms: 'bar' })))
		const figure = dom(result.html).querySelector('figure.chart')

		expect(figure.querySelector('svg')).toBeNull()
		expect([...figure.querySelectorAll('tbody tr')].map((row) => row.textContent)).toEqual([
			'Apr80',
			'May110'
		])
		expect(result.warnings[0].message).toMatch(/geoms/)
	})

	it('are drawn for the EPUB as XHTML with no script', () => {
		const { html } = render(fence(bars({ data: '../data/spring.json' })), { target: 'epub' })

		expect(html).toMatch(/<figure class="chart"><svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
		expect(html).not.toMatch(/<script/)
	})

	it('leave other code blocks alone', () => {
		const html = render('```js\nconst chart = 1\n```').html

		expect(dom(html).querySelector('pre code.language-js').textContent).toBe('const chart = 1\n')
		expect(dom(html).querySelector('figure')).toBeNull()
	})
})

describe('validating a book with charts', () => {
	it('reports charts that cannot be drawn, but not missing Mermaid tools', async () => {
		const { validateBook } = await import('../../src/core/book.js')
		const book = {
			metadata: { title: 'Report' },
			contents: [
				{
					id: 'q1',
					file: 'q1.md',
					title: 'Q1',
					content: `${fence('{ "x": ')}\n\n\`\`\`mermaid\ngraph TD; A-->B\n\`\`\``
				}
			],
			assets: []
		}

		const messages = validateBook(book).warnings.map((warning) => warning.message)

		expect(messages).toEqual([
			expect.stringMatching(/^q1\.md: a chart could not be drawn: its JSON/)
		])
	})
})

describe('CSV data', () => {
	it('types a column as numbers only when every value in it is a number', () => {
		// a column of codes with leading zeros (hours, ids) stays text throughout
		expect(parseCsv('hour,count,share,zero,mixed\n06,6,0.5,0,1\n18,12,.25,0,n/a\n')).toEqual([
			{ hour: '06', count: 6, share: 0.5, zero: 0, mixed: '1' },
			{ hour: '18', count: 12, share: 0.25, zero: 0, mixed: 'n/a' }
		])
	})
})
