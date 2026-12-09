import { describe, it, expect, beforeAll } from 'vitest'
import path from 'path'
import { JSDOM } from 'jsdom'
import { loadFolder } from '../../src/core/loader.js'
import { createRenderer } from '../../src/render/pipeline.js'

const DESIGN_DOCS = path.join('spec', 'fixtures', 'design-docs')
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text>Ledger</text></svg>'

const dom = (html) => new JSDOM(html).window.document

describe('images and SVG', () => {
	let book
	const page = (id) => book.contents.find((item) => item.id === id)

	beforeAll(async () => {
		book = await loadFolder(DESIGN_DOCS)
	})

	describe('referenced images', () => {
		it('point at the asset route on the site and report the asset', () => {
			const { html, assets } = createRenderer({ target: 'site', book }).render(
				page('02-architecture/README')
			)
			const img = dom(html).querySelector('img')

			expect(img.getAttribute('src')).toBe('/02-architecture/diagram.svg')
			expect(img.getAttribute('alt')).toBe('Service flow')
			expect(assets).toEqual(['02-architecture/diagram.svg'])
		})

		it('keep the relative path in the EPUB', () => {
			const { html } = createRenderer({ target: 'epub', book }).render(
				page('02-architecture/README')
			)
			expect(html).toContain('src="diagram.svg"')
		})

		it('report a missing image as broken', () => {
			const tiny = {
				contents: [{ id: 'a', file: 'a.md', content: '![x](missing.png)' }],
				assets: []
			}

			const { brokenLinks, assets } = createRenderer({ target: 'site', book: tiny }).render(
				tiny.contents[0]
			)

			expect(brokenLinks).toEqual([{ from: 'a', href: 'missing.png', reason: 'file-not-found' }])
			expect(assets).toEqual([])
		})
	})

	describe('inline SVG', () => {
		it('replaces an image marked {inline} with the SVG markup', () => {
			const { html } = createRenderer({ target: 'site', book }).render(
				page('02-architecture/01-data-flow')
			)
			const svg = dom(html).querySelector('svg')

			expect(svg).not.toBeNull()
			expect(svg.getAttribute('role')).toBe('img')
			expect(svg.getAttribute('aria-label')).toBe('Service flow')
			expect(svg.textContent).toContain('Ledger Service')
			expect(html).not.toContain('{inline}')
			expect(dom(html).querySelector('img')).toBeNull()
		})

		it('inlines every SVG image when front matter says svg: inline', () => {
			const tiny = {
				contents: [{ id: 'a', file: 'a.md', svg: 'inline', content: '![Diagram](d.svg)' }],
				assets: [{ file: 'd.svg', content: SVG }]
			}

			const { html, assets } = createRenderer({ target: 'site', book: tiny }).render(
				tiny.contents[0]
			)

			expect(dom(html).querySelector('svg text').textContent).toBe('Ledger')
			expect(assets).toEqual([])
		})

		it('keeps the EPUB output well-formed XML', () => {
			const tiny = {
				contents: [{ id: 'a', file: 'a.md', content: '![Diagram](d.svg){inline}' }],
				assets: [{ file: 'd.svg', content: `<?xml version="1.0"?>\n${SVG}` }]
			}

			const { html } = createRenderer({ target: 'epub', book: tiny }).render(tiny.contents[0])
			const xml = new JSDOM(`<div xmlns="http://www.w3.org/1999/xhtml">${html}</div>`, {
				contentType: 'application/xml'
			}).window.document

			expect(xml.querySelector('parsererror')).toBeNull()
			expect(html).not.toContain('<?xml')
		})
	})
})
