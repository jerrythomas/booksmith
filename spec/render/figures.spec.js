import { describe, it, expect } from 'vitest'
import { JSDOM } from 'jsdom'
import { createRenderer } from '../../src/render/pipeline.js'

const MAP = '<svg viewBox="0 0 10 10"><circle r="4"/></svg>'
const ROWS = '[{"month":"Jan","sales":1},{"month":"Feb","sales":2}]'
const chart = (meta) =>
	`\`\`\`chart ${meta}\n{ "caption": "Sales", "data": ${ROWS}, "x": "month", "y": "sales", "geoms": [{ "type": "bar" }] }\n\`\`\``

/** A book: a landing page, two single-page chapters and a part with two pages. */
function book() {
	const page = (id, file, content) => ({ id, file, title: id, content })
	const contents = [
		page('README', 'README.md', '# Book\n\n![Cover art](map.svg){#fig:cover}'),
		page(
			'01-intro',
			'01-intro.md',
			'# Intro\n\n```mermaid {#fig:flow caption="Flow"}\ngraph TD; A-->B\n```\n\n![decoration](map.svg)'
		),
		page('02-part/README', '02-part/README.md', '# Part\n\n![First](../map.svg){#fig:first}'),
		page('02-part/01-a', '02-part/01-a.md', '# A\n\n![Map of A](../map.svg){#fig:a inline}'),
		page(
			'03-results',
			'03-results.md',
			[
				'# Results',
				'',
				chart('{#fig:sales}'),
				'',
				'![Harbour](map.svg){#fig:map}',
				'',
				'Table: Sales by region {#tbl:regions}',
				'',
				'| Region | Sales |',
				'| --- | --- |',
				'| North | 3 |'
			].join('\n')
		)
	]
	const node = (id, path, children = []) => ({ id, title: id, path, headings: [], children })
	const nav = [
		node('README', 'README.md'),
		node('01-intro', '01-intro.md'),
		node('02-part/README', '02-part/README.md', [node('02-part/01-a', '02-part/01-a.md')]),
		node('03-results', '03-results.md')
	]
	return { contents, nav, assets: [{ file: 'map.svg', content: MAP }] }
}

function render(id, target = 'site') {
	const value = book()
	const renderer = createRenderer({ target, book: value, mermaid: { command: null } })
	const result = renderer.render(value.contents.find((item) => item.id === id))
	return { ...result, doc: new JSDOM(`<body>${result.html}</body>`).window.document }
}

const caption = (doc, id) =>
	doc.querySelector(`#${id} figcaption, #${id} caption`)?.textContent.replace(/\s+/g, ' ').trim()

describe('figures', () => {
	it('are numbered per chapter in reading order', () => {
		const { doc } = render('03-results')

		expect(caption(doc, 'fig-sales')).toBe('Figure 3.1 Sales')
		expect(caption(doc, 'fig-map')).toBe('Figure 3.2 Harbour')
		expect(doc.querySelector('#fig-sales svg')).not.toBeNull()
		expect(doc.querySelector('#fig-map img').getAttribute('src')).toBe('/map.svg')
	})

	it('count every page of a chapter, the part page first', () => {
		expect(caption(render('02-part/README').doc, 'fig-first')).toBe('Figure 2.1 First')
		expect(caption(render('02-part/01-a').doc, 'fig-a')).toBe('Figure 2.2 Map of A')
	})

	it('can be inlined SVG as well', () => {
		const { doc } = render('02-part/01-a')

		expect(doc.querySelector('figure#fig-a > svg')).not.toBeNull()
		expect(doc.querySelector('figure#fig-a p')).toBeNull()
	})

	it('on the landing page are numbered without a chapter', () => {
		expect(caption(render('README').doc, 'fig-cover')).toBe('Figure 1 Cover art')
	})

	it('are only made from pictures given an id', () => {
		const { doc } = render('01-intro')

		expect(doc.querySelectorAll('figure').length).toBe(1)
		expect(doc.querySelector('img[alt="decoration"]').closest('figure')).toBeNull()
	})

	it('include Mermaid diagrams, kept as code when the CLI is missing', () => {
		const { doc } = render('01-intro')

		expect(caption(doc, 'fig-flow')).toBe('Figure 1.1 Flow')
		expect(doc.querySelector('#fig-flow pre code.language-mermaid')).not.toBeNull()
	})

	it('render the same way for the EPUB', () => {
		const { html } = render('03-results', 'epub')

		expect(html).toContain('<figure class="chart" id="fig-sales">')
		expect(html).toMatch(
			/<figcaption><span class="figure-label">Figure 3\.2<\/span> Harbour<\/figcaption>/
		)
	})
})

describe('tables', () => {
	it('with a caption line are numbered and captioned, the line removed', () => {
		const { doc } = render('03-results')

		expect(caption(doc, 'tbl-regions')).toBe('Table 3.1 Sales by region')
		expect(doc.querySelector('table#tbl-regions caption').parentElement.tagName).toBe('TABLE')
		expect(doc.body.textContent).not.toContain('Table: Sales')
	})
})
