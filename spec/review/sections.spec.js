import { describe, it, expect, beforeAll } from 'vitest'
import path from 'path'
import { JSDOM } from 'jsdom'
import { loadBook } from '../../src/core/io.js'
import { createRenderer } from '../../src/render/pipeline.js'
import { hastSections, domSections } from '../../src/review/sections.js'

describe('section text', () => {
	it('splits a page at its headings, leaving out heading text and inline SVG', () => {
		const html =
			'<p>Lead <em>text</em>.</p>\n<h2 id="queues">Queues</h2>\n<p>Retries are <strong>unbounded</strong>.</p>\n' +
			'<svg><text>Gateway</text></svg>\n<h3 id="dlq">DLQ</h3>\n<p>Parked.</p>'
		const article = new JSDOM(`<article>${html}</article>`).window.document.querySelector('article')

		expect(domSections(article)).toEqual([
			{ heading: null, text: 'Lead text.\n' },
			{ heading: 'queues', text: '\nRetries are unbounded.\n\n' },
			{ heading: 'dlq', text: '\nParked.' }
		])
	})

	describe.each([path.join('spec', 'fixtures', 'design-docs'), 'docs'])('on %s', (folder) => {
		let book
		let renderer

		beforeAll(async () => {
			book = await loadBook(folder)
			renderer = createRenderer({ target: 'site', book, mermaid: { command: null } })
		})

		it('gives the same text from the rendered tree (Node) and the page (browser)', () => {
			for (const item of book.contents) {
				const { html, hast } = renderer.render(item)
				const article = new JSDOM(`<article>${html}</article>`).window.document.querySelector(
					'article'
				)
				expect(domSections(article), item.id).toEqual(hastSections(hast))
			}
		})
	})
})
