import { describe, it, expect, beforeAll } from 'vitest'
import path from 'path'
import { JSDOM } from 'jsdom'
import { loadBook } from '../../src/core/io.js'
import { validateBook } from '../../src/core/book.js'
import { createRenderer } from '../../src/render/pipeline.js'

describe('the sample data story (examples/data-story)', () => {
	let book
	let doc
	let result

	beforeAll(async () => {
		book = await loadBook(path.join('examples', 'data-story'))
		result = createRenderer({ target: 'site', book, mermaid: { command: null } }).render(
			book.contents[0]
		)
		doc = new JSDOM(`<body>${result.html}</body>`).window.document
	})

	it('validates with no warnings', () => {
		expect(validateBook(book).warnings).toEqual([])
	})

	it('tells its five scenes from JSON', () => {
		expect(result.scenes.map((scene) => scene.id)).toEqual([
			'morning',
			'ships',
			'cargo',
			'mix',
			'dusk'
		])
	})

	it('builds up a chart in each chart scene, one inside a layer', () => {
		const marks = (selector) => doc.querySelectorAll(`${selector} [data-reveal-step]`).length

		expect(marks('#ships figure.chart')).toBe(12)
		expect(marks('#cargo .emaki-layer figure.chart')).toBeGreaterThan(12)
		expect(marks('#mix figure.chart')).toBe(4)
	})
})
