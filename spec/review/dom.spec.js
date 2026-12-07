import { describe, it, expect, beforeAll } from 'vitest'
import path from 'path'
import { JSDOM } from 'jsdom'
import { loadBook } from '../../src/core/io.js'
import { createRenderer } from '../../src/render/pipeline.js'
import { hastSections } from '../../src/review/sections.js'
import { selectionOffsets, rangeFor, svgElementFor, svgTargetFor } from '../../src/review/dom.js'

/** A page rendered by the real pipeline, as the browser sees it (jsdom) and as Node sees it (hast). */
async function renderedPage(id) {
	const book = await loadBook(path.join('spec', 'fixtures', 'design-docs'))
	const renderer = createRenderer({ target: 'site', book, mermaid: { command: null } })
	const { html, hast } = renderer.render(book.contents.find((item) => item.id === id))
	const { document } = new JSDOM(`<article>${html}</article>`).window
	return { document, article: document.querySelector('article'), sections: hastSections(hast) }
}

/** A DOM range over the first occurrence of `text` inside one text node. */
function rangeOver(document, article, text) {
	const walker = document.createTreeWalker(article, 4)
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		const at = node.data.indexOf(text)
		if (at >= 0) {
			const range = document.createRange()
			range.setStart(node, at)
			range.setEnd(node, at + text.length)
			return range
		}
	}
	throw new Error(`no text node holds ${text}`)
}

describe('selections and highlights in the page', () => {
	let page

	beforeAll(async () => {
		page = await renderedPage('02-architecture/01-data-flow')
	})

	it('turns a selection into the same section offsets the server computes', () => {
		const range = rangeOver(page.document, page.article, 'retries are unbounded')
		const offsets = selectionOffsets(page.article, range)
		const section = page.sections.find((s) => s.heading === offsets.heading)

		expect(offsets.heading).toBe('queues')
		expect(section.text.slice(offsets.start, offsets.end)).toBe('retries are unbounded')
	})

	it('handles selections whose ends are elements rather than text', () => {
		const { document } = new JSDOM(
			'<article><h2 id="a">A</h2><p>Retries are <strong>unbounded</strong>.</p></article>'
		).window
		const article = document.querySelector('article')
		const range = document.createRange()
		range.selectNodeContents(article.querySelector('strong'))

		expect(selectionOffsets(article, range)).toEqual({ heading: 'a', start: 12, end: 21 })
		expect(rangeFor(article, { heading: 'a', start: 12, end: 21 }).toString()).toBe('unbounded')
	})

	it('refuses a selection across sections, outside the article, or empty', () => {
		const across = page.document.createRange()
		across.setStart(rangeOver(page.document, page.article, 'Today').startContainer, 0)
		across.setEnd(rangeOver(page.document, page.article, 'exactly-once').endContainer, 3)
		const empty = rangeOver(page.document, page.article, 'Today')
		empty.collapse(true)

		expect(selectionOffsets(page.article, across)).toBeNull()
		expect(selectionOffsets(page.article, empty)).toBeNull()
		const outside = page.document.createRange()
		outside.selectNodeContents(page.document.body)
		expect(selectionOffsets(page.article, outside)).toBeNull()
	})

	it('turns stored offsets back into a range over the same words', () => {
		const section = page.sections.find((s) => s.heading === 'settlement')
		const start = section.text.indexOf('exactly-once')
		const range = rangeFor(page.article, { heading: 'settlement', start, end: start + 12 })

		expect(range.toString()).toBe('exactly-once')
	})

	it('finds a diagram element, and makes a target from a clicked one', () => {
		const label = svgElementFor(page.article, { index: 0, elementId: null, text: 'Ledger Service' })

		expect(label.textContent).toBe('Ledger Service')
		expect(svgTargetFor(page.article, label)).toEqual({
			heading: 'queues',
			svg: { label: 'Service flow', source: null, elementId: null, text: 'Ledger Service' }
		})
		// a shape with neither an id nor text is not something a reader can point at
		expect(svgTargetFor(page.article, page.article.querySelector('svg rect'))).toBeNull()
	})

	it('targets an SVG image as a whole', async () => {
		const readme = await renderedPage('02-architecture/README')
		const image = readme.article.querySelector('img')

		// the image follows the page's "# Architecture" heading, so that is its section
		expect(svgTargetFor(readme.article, image)).toEqual({
			heading: 'architecture',
			svg: {
				label: 'Service flow',
				source: '/02-architecture/diagram.svg',
				elementId: null,
				text: null
			}
		})
		expect(svgElementFor(readme.article, { index: 0, elementId: null, text: null })).toBe(image)
	})
})
