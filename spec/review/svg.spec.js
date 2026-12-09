import { describe, it, expect, beforeAll } from 'vitest'
import path from 'path'
import { JSDOM } from 'jsdom'
import { loadBook } from '../../src/core/io.js'
import { createRenderer } from '../../src/render/pipeline.js'
import { hastDiagrams, domDiagrams, resolveSvgTarget } from '../../src/review/svg.js'

const FIXTURE = path.join('spec', 'fixtures', 'design-docs')

const DIAGRAMS = [
	{
		heading: 'queues',
		label: 'Service flow',
		source: null,
		elements: [
			{ id: 'svg1-gateway', text: 'Gateway' },
			{ id: null, text: 'Ledger Service' }
		]
	}
]

describe('diagram targets', () => {
	describe.each([FIXTURE, 'docs'])('on %s', (folder) => {
		let book
		let renderer

		beforeAll(async () => {
			book = await loadBook(folder)
			renderer = createRenderer({ target: 'site', book, mermaid: { command: null } })
		})

		it('lists the same diagrams from the rendered tree and from the page', () => {
			for (const item of book.contents) {
				const { html, hast } = renderer.render(item)
				const article = new JSDOM(`<article>${html}</article>`).window.document.querySelector(
					'article'
				)
				expect(domDiagrams(article), item.id).toEqual(hastDiagrams(hast))
			}
		})
	})

	it('finds inline diagrams with their labelled text elements, and SVG images by source', async () => {
		const book = await loadBook(FIXTURE)
		const renderer = createRenderer({ target: 'site', book, mermaid: { command: null } })
		const page = (id) => renderer.render(book.contents.find((item) => item.id === id)).hast

		expect(hastDiagrams(page('02-architecture/01-data-flow'))).toEqual([
			{
				heading: 'queues',
				label: 'Service flow',
				source: null,
				elements: [
					{ id: null, text: 'Gateway' },
					{ id: null, text: 'Ledger Service' }
				]
			}
		])
		expect(hastDiagrams(page('02-architecture/README'))).toEqual([
			expect.objectContaining({
				label: 'Service flow',
				source: '/02-architecture/diagram.svg',
				elements: []
			})
		])
	})

	it('finds an element by id, even when its text changed', () => {
		const target = {
			heading: 'queues',
			svg: { label: 'Service flow', elementId: 'svg1-gateway', text: 'Gateway' }
		}
		const renamed = [{ ...DIAGRAMS[0], elements: [{ id: 'svg1-gateway', text: 'API Gateway' }] }]

		expect(resolveSvgTarget(target, renamed)).toEqual({
			heading: 'queues',
			svg: { index: 0, elementId: 'svg1-gateway', text: 'API Gateway' },
			method: 'svg-id'
		})
	})

	it('finds an element without an id by its text', () => {
		const target = {
			heading: 'queues',
			svg: { label: 'Service flow', elementId: null, text: 'Ledger Service' }
		}

		expect(resolveSvgTarget(target, DIAGRAMS)).toEqual({
			heading: 'queues',
			svg: { index: 0, elementId: null, text: 'Ledger Service' },
			method: 'svg-text'
		})
	})

	it('finds a whole SVG image by its source', () => {
		const diagrams = [{ heading: null, label: 'Flow', source: '/a/diagram.svg', elements: [] }]
		const target = {
			heading: null,
			svg: { label: 'Service flow', source: '/a/diagram.svg', elementId: null, text: null }
		}

		expect(resolveSvgTarget(target, diagrams)).toEqual({
			heading: null,
			svg: { index: 0, elementId: null, text: null },
			method: 'svg'
		})
	})

	it('orphans a target whose element or diagram is gone', () => {
		const target = {
			heading: 'queues',
			svg: { label: 'Service flow', elementId: null, text: 'Ledger Service' }
		}
		const relabelled = [{ ...DIAGRAMS[0], elements: [{ id: null, text: 'Ledger' }] }]

		expect(resolveSvgTarget(target, relabelled)).toBeNull()
		expect(resolveSvgTarget(target, [])).toBeNull()
	})
})
