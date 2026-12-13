import { describe, it, expect } from 'vitest'
import { JSDOM } from 'jsdom'
import { createRenderer } from '../../src/render/pipeline.js'
import { validateBook } from '../../src/core/book.js'

const MAP = '<svg viewBox="0 0 10 10"><circle r="4"/></svg>'

/** Two chapters with figures and a table, and a part page that refers to them. */
function book() {
	const page = (id, file, content) => ({ id, file, title: id, content })
	const contents = [
		page(
			'01-intro',
			'01-intro.md',
			[
				'# Intro',
				'',
				'![Flow](map.svg){#fig:flow}',
				'',
				'See @fig:map, @tbl:regions and @fig:flow; not @fig:nowhere, nor `@fig:map` in code.',
				'Mail me@fig:map is not a reference.'
			].join('\n')
		),
		page('02-part/01-a', '02-part/01-a.md', '# A\n\nAs @fig:map shows.'),
		page(
			'03-results',
			'03-results.md',
			[
				'# Results',
				'',
				'![Harbour](map.svg){#fig:map}',
				'',
				'Table: Regions {#tbl:regions}',
				'',
				'| Region | Sales |',
				'| --- | --- |',
				'| North | 3 |'
			].join('\n')
		)
	]
	const node = (id, path, children = []) => ({ id, title: id, path, headings: [], children })
	const nav = [
		node('01-intro', '01-intro.md'),
		node('02-part', null, [node('02-part/01-a', '02-part/01-a.md')]),
		node('03-results', '03-results.md')
	]
	return { metadata: { title: 'Refs' }, contents, nav, assets: [{ file: 'map.svg', content: MAP }] }
}

function render(id, target = 'site') {
	const value = book()
	const renderer = createRenderer({ target, book: value, mermaid: { command: null } })
	const result = renderer.render(value.contents.find((item) => item.id === id))
	const doc = new JSDOM(`<body>${result.html}</body>`).window.document
	const links = [...doc.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')])
	return { ...result, doc, links }
}

describe('figure and table references', () => {
	it('become links labelled with the number, on the site', () => {
		expect(render('01-intro').links).toEqual([
			['Figure 3.1', '/03-results/#fig-map'],
			['Table 3.1', '/03-results/#tbl-regions'],
			['Figure 1.1', '#fig-flow']
		])
	})

	it('point at the XHTML file holding the figure in the EPUB', () => {
		expect(render('01-intro', 'epub').links[0]).toEqual(['Figure 3.1', '03-results.xhtml#fig-map'])
		expect(render('02-part/01-a', 'epub').links).toEqual([
			['Figure 3.1', '../03-results.xhtml#fig-map']
		])
	})

	it('to an unknown id stay as written and are reported', () => {
		const { doc, brokenLinks } = render('01-intro')

		expect(doc.body.textContent).toContain('not @fig:nowhere')
		expect(brokenLinks).toEqual([
			{ from: '01-intro', href: '@fig:nowhere', reason: 'figure-not-found' }
		])
	})

	it('are left alone in code and inside words', () => {
		const { doc } = render('01-intro')

		expect(doc.querySelector('code').textContent).toBe('@fig:map')
		expect(doc.body.textContent).toContain('me@fig:map is not')
	})

	it('that point nowhere are listed by validate', () => {
		const warnings = validateBook(book()).warnings.map((warning) => warning.message)

		expect(warnings).toContain(
			'01-intro.md links to @fig:nowhere, which is not a figure or table in the book'
		)
	})
})
