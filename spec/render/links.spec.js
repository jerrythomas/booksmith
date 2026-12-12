import { describe, it, expect, beforeAll } from 'vitest'
import path from 'path'
import { JSDOM } from 'jsdom'
import { loadFolder } from '../../src/core/loader.js'
import { createRenderer } from '../../src/render/pipeline.js'

const DESIGN_DOCS = path.join('spec', 'fixtures', 'design-docs')

/** All hrefs of the anchors in a rendered fragment, in document order. */
const hrefs = (html) =>
	Array.from(new JSDOM(html).window.document.querySelectorAll('a')).map((a) =>
		a.getAttribute('href')
	)

describe('internal links', () => {
	let book
	const page = (id) => book.contents.find((item) => item.id === id)

	beforeAll(async () => {
		book = await loadFolder(DESIGN_DOCS)
	})

	describe('site target', () => {
		it('rewrites Markdown links to page routes and keeps fragments', () => {
			const { html } = createRenderer({ target: 'site', book }).render(page('README'))
			expect(hrefs(html)).toEqual(['/01-overview/', '/02-architecture/01-data-flow/#queues'])
		})

		it('routes a folder README to the folder and resolves ../ links', () => {
			const renderer = createRenderer({ target: 'site', book })

			expect(hrefs(renderer.render(page('01-overview')).html)[0]).toBe('/02-architecture/')
			expect(hrefs(renderer.render(page('02-architecture/01-data-flow')).html)).toEqual([
				'/01-overview/#goals'
			])
		})
	})

	describe('epub target', () => {
		it('points relative links at the packaged XHTML files', () => {
			const renderer = createRenderer({ target: 'epub', book })

			expect(hrefs(renderer.render(page('README')).html)).toEqual([
				'01-overview.xhtml',
				'02-architecture/01-data-flow.xhtml#queues'
			])
			expect(hrefs(renderer.render(page('02-architecture/01-data-flow')).html)).toEqual([
				'../01-overview.xhtml#goals'
			])
		})
	})

	describe('broken links', () => {
		const tiny = {
			contents: [
				{
					id: 'a',
					file: 'a.md',
					content: [
						'# A',
						'',
						'[ok](b.md#real) [self](#a) [bad fragment](b.md#nope) [bad self](#nope)',
						'[escape](../../etc/passwd.md) [web](https://example.com) [mail](mailto:x@example.com)'
					].join('\n')
				},
				{ id: 'b', file: 'b.md', content: '# B\n\n## Real' }
			],
			assets: []
		}

		it('reports links to missing files', () => {
			const { brokenLinks } = createRenderer({ target: 'site', book }).render(page('01-overview'))
			expect(brokenLinks).toEqual([
				{ from: '01-overview', href: 'archive.md', reason: 'file-not-found' }
			])
		})

		it('reports missing fragments and links that leave the book', () => {
			const { brokenLinks } = createRenderer({ target: 'site', book: tiny }).render(
				tiny.contents[0]
			)

			expect(brokenLinks).toEqual([
				{ from: 'a', href: 'b.md#nope', reason: 'fragment-not-found' },
				{ from: 'a', href: '#nope', reason: 'fragment-not-found' },
				{ from: 'a', href: '../../etc/passwd.md', reason: 'outside-book' }
			])
		})

		it('leaves external, mail and valid links alone', () => {
			const { html } = createRenderer({ target: 'site', book: tiny }).render(tiny.contents[0])

			expect(hrefs(html)).toEqual(
				expect.arrayContaining(['/b/#real', '#a', 'https://example.com', 'mailto:x@example.com'])
			)
		})
	})

	it('matches fragments with non-ASCII letters to their headings', () => {
		const tiny = {
			contents: [
				{
					id: 'a',
					file: 'a.md',
					content: '# Café\n\n[there](b.md#café-crème) [here](#café)'
				},
				{ id: 'b', file: 'b.md', content: '# B\n\n## Café crème' }
			]
		}

		const { html, brokenLinks } = createRenderer({ target: 'site', book: tiny }).render(
			tiny.contents[0]
		)

		expect(brokenLinks).toEqual([])
		expect(hrefs(html).map(decodeURIComponent)).toEqual(['/b/#café-crème', '#café'])
	})

	it('reports a malformed percent-escape as broken instead of failing the render', () => {
		const tiny = { contents: [{ id: 'a', file: 'a.md', content: '[bad](bad%zz.md)' }] }

		const { brokenLinks } = createRenderer({ target: 'site', book: tiny }).render(tiny.contents[0])

		expect(brokenLinks).toEqual([{ from: 'a', href: 'bad%zz.md', reason: 'file-not-found' }])
	})

	it('finds no broken links in a page whose links are all valid', () => {
		const { brokenLinks } = createRenderer({ target: 'site', book }).render(page('README'))
		expect(brokenLinks).toEqual([])
	})
})
