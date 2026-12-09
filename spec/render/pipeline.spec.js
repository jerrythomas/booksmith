import { describe, it, expect } from 'vitest'
import { JSDOM } from 'jsdom'
import { createRenderer } from '../../src/render/pipeline.js'
import { extractHeadings } from '../../src/render/headings.js'

const page = (content) => ({ id: 'page', file: 'page.md', content })

function parseXhtmlFragment(html) {
	const doc = new JSDOM(`<div xmlns="http://www.w3.org/1999/xhtml">${html}</div>`, {
		contentType: 'application/xml'
	}).window.document
	return doc.querySelector('parsererror') ? null : doc
}

describe('createRenderer', () => {
	const site = createRenderer({ target: 'site' })
	const epub = createRenderer({ target: 'epub' })

	it('renders GitHub-flavoured Markdown', () => {
		const { html } = site.render(
			page(
				[
					'| a | b |',
					'| - | - |',
					'| 1 | 2 |',
					'',
					'~~old~~ and https://example.com',
					'',
					'- [x] done'
				].join('\n')
			)
		)

		expect(html).toContain('<table>')
		expect(html).toContain('<del>old</del>')
		expect(html).toContain('<a href="https://example.com">https://example.com</a>')
		expect(html).toContain('type="checkbox"')
	})

	it('strips front matter that is still in the content', () => {
		const { html } = site.render(page('---\ntitle: Hidden\n---\n\n# Shown'))

		expect(html).not.toContain('Hidden')
		expect(html).toContain('Shown')
	})

	it('gives headings unique, stable ids', () => {
		const { html } = site.render(page('## Data Flow\n\n## Data Flow'))

		expect(html).toContain('<h2 id="data-flow">Data Flow</h2>')
		expect(html).toContain('<h2 id="data-flow-1">Data Flow</h2>')
	})

	it('reports the same headings the navigation outline uses', () => {
		const markdown = '# Top\n\n> ## Quoted\n\n## The `cache` layer\n\n## Notes\n\n## Notes'
		const { headings } = site.render(page(markdown))

		expect(headings).toEqual(extractHeadings(markdown))
	})

	it('produces the same structure for the site and EPUB targets', () => {
		const markdown = '# Title\n\nText with *emphasis*.\n\n![alt](https://example.com/x.png)\n\n---'
		const siteDoc = new JSDOM(site.render(page(markdown)).html).window.document
		const epubDoc = parseXhtmlFragment(epub.render(page(markdown)).html)

		expect(epubDoc.querySelector('div').textContent).toBe(siteDoc.body.textContent)
		expect(epubDoc.querySelectorAll('h1, em, img, hr')).toHaveLength(4)
	})

	it('serialises EPUB output as well-formed XHTML', () => {
		const { html } = epub.render(
			page('Line one  \nline two\n\n![x](https://example.com/x.png)\n\n***')
		)

		expect(parseXhtmlFragment(html)).not.toBeNull()
		expect(html).toContain('<br />')
	})
})
