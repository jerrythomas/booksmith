import { describe, it, expect } from 'vitest'
import { htmlToMarkdown } from '../../../src/formats/epub/html-to-md.js'

const md = (html, options) => htmlToMarkdown(html, options)

describe('HTML to Markdown', () => {
	it.each([
		[
			'headings',
			'<h1>Title</h1><h2>Part</h2><h3>Section</h3>',
			'# Title\n\n## Part\n\n### Section'
		],
		[
			'emphasis',
			'<p><em>soft</em> and <strong>loud</strong> and <i>also</i></p>',
			'*soft* and **loud** and *also*'
		],
		[
			'links',
			'<p><a href="https://example.com/x">Example</a></p>',
			'[Example](https://example.com/x)'
		],
		['unordered lists', '<ul><li>one</li><li>two</li></ul>', '-   one\n-   two'],
		['ordered lists', '<ol><li>first</li><li>second</li></ol>', '1.  first\n2.  second'],
		['inline code', '<p>run <code>npm test</code></p>', 'run `npm test`'],
		[
			'code blocks',
			'<pre><code>let a = 1\nlet b = 2</code></pre>',
			'```\nlet a = 1\nlet b = 2\n```'
		],
		['block quotes', '<blockquote><p>Quoted.</p></blockquote>', '> Quoted.'],
		['images', '<p><img src="images/map.png" alt="Map"/></p>', '![Map](images/map.png)'],
		['horizontal rules', '<p>a</p><hr/><p>b</p>', 'a\n\n---\n\nb']
	])('keeps %s', (_name, html, expected) => {
		expect(md(html)).toBe(expected)
	})

	it('keeps tables as GFM tables', () => {
		const html =
			'<table><thead><tr><th>Name</th><th>Size</th></tr></thead><tbody><tr><td>a</td><td>1</td></tr><tr><td>b</td><td>2</td></tr></tbody></table>'

		expect(md(html)).toBe('| Name | Size |\n| --- | --- |\n| a | 1 |\n| b | 2 |')
	})

	it('handles the mixed-formatting chapter from the spec', () => {
		const html =
			'<h2>Results</h2><p>An <em>early</em> finding:</p><table><thead><tr><th>Run</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table><ol><li>Measure</li></ol><p><img src="map.png" alt="Map"/></p>'
		const out = md(html)

		expect(out).toMatch(/^## Results/m)
		expect(out).toContain('*early*')
		expect(out).toContain('| Run |')
		expect(out).toMatch(/^1\.\s+Measure/m)
		expect(out).toContain('![Map](map.png)')
	})

	it('accepts a DOM element as well as an HTML string', async () => {
		const { JSDOM } = await import('jsdom')
		const body = new JSDOM('<body><h2>From the DOM</h2></body>').window.document.body

		expect(md(body)).toBe('## From the DOM')
	})

	it('rewrites links and images through the hooks it is given', () => {
		const out = md('<p><a href="ch2.xhtml#x">Next</a> <img src="../img/a.png" alt="A"/></p>', {
			link: (href) => `chapter-2.md${href.slice(href.indexOf('#'))}`,
			image: (src) => src.replace('../img/', 'images/')
		})

		expect(out).toBe('[Next](chapter-2.md#x) ![A](images/a.png)')
	})
})
