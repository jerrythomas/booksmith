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

	it('rewrites links and images inside the HTML it keeps', () => {
		const hooks = {
			link: (href) => `notes.md${href.slice(href.indexOf('#'))}`,
			image: (src) => src.replace('../img/', 'images/')
		}
		const note = md('<p>A claim.<sup><a href="split_027.html#n1">[1]</a></sup></p>', hooks)
		// a table with no heading row is kept as HTML by the GFM plugin
		const table = md(
			'<table><tr><td><a href="split_001.html#p4">4</a></td><td><img src="../img/t.png" alt="T"/></td></tr></table>',
			hooks
		)

		expect(note).toBe('A claim.<sup><a href="notes.md#n1">[1]</a></sup>')
		expect(table).toContain('<a href="notes.md#p4">4</a>')
		expect(table).toContain('src="images/t.png"')
		expect(table).not.toContain('split_001.html')
	})
})

describe('HTML with no plain Markdown equivalent', () => {
	it('turns a figure into its image and an italic caption', () => {
		expect(md('<figure><img src="a.png" alt="A"/><figcaption>The map</figcaption></figure>')).toBe(
			'![A](a.png)\n\n*The map*'
		)
	})

	it('turns EPUB footnotes into GFM footnotes', () => {
		const html =
			'<p>A claim<a epub:type="noteref" href="#n1">1</a>.</p><aside epub:type="footnote" id="n1"><p>The source.</p></aside>'

		expect(md(html)).toBe('A claim[^n1].\n\n[^n1]: The source.')
	})

	it('understands ARIA footnote roles too', () => {
		const html =
			'<p>Fact<a role="doc-noteref" href="#fn-2">2</a></p><div role="doc-footnote" id="fn-2"><p>Proof.</p></div>'

		expect(md(html)).toBe('Fact[^fn-2]\n\n[^fn-2]: Proof.')
	})

	it.each([
		[
			'subscripts and superscripts',
			'<p>H<sub>2</sub>O and x<sup>2</sup></p>',
			'H<sub>2</sub>O and x<sup>2</sup>'
		],
		[
			'definition lists',
			'<dl><dt>Term</dt><dd>Meaning</dd></dl>',
			'<dl><dt>Term</dt><dd>Meaning</dd></dl>'
		],
		['keyboard keys', '<p>Press <kbd>Ctrl</kbd></p>', 'Press <kbd>Ctrl</kbd>']
	])('keeps %s as HTML', (_name, html, expected) => {
		expect(md(html)).toBe(expected)
	})

	it('sanitises the HTML it keeps', () => {
		expect(md('<p><sup onclick="x()" style="color:red">1</sup></p>')).toBe('<sup>1</sup>')
		const svg = md(
			'<p><svg viewBox="0 0 2 2"><script>x()</script><circle r="1" onload="x()"/></svg></p>'
		)
		expect(svg).toContain('<svg')
		expect(svg).not.toMatch(/script|onload/)
	})

	it('drops scripts, styles and embedded documents, and javascript: links', () => {
		const html =
			'<p>Hi</p><script>alert(1)</script><style>p{color:red}</style><iframe src="https://evil.example"></iframe><p onclick="x()">Clicked.</p><p><a href="javascript:x()">bad link</a></p>'

		expect(md(html)).toBe('Hi\n\nClicked.\n\nbad link')
	})
})

describe('messy publisher markup', () => {
	it.each([
		[
			'italic classes',
			'<p>A <span class="i">styled</span> and <span class="calibre italic">another</span> word.</p>',
			'A *styled* and *another* word.'
		],
		['bold classes', '<p>A <span class="bold">strong</span> claim.</p>', 'A **strong** claim.'],
		[
			'inline styles',
			'<p><span style="font-style: italic">tilted</span> and <span style="font-weight:700">heavy</span></p>',
			'*tilted* and **heavy**'
		],
		['runs of line breaks', '<p>Line one<br/><br/><br/>Line two</p>', 'Line one  \nLine two'],
		[
			'empty paragraphs',
			'<p>One.</p><p>&nbsp;</p><p class="blank"> </p><p>Two.</p>',
			'One.\n\nTwo.'
		]
	])('normalises %s', (_name, html, expected) => {
		expect(md(html)).toBe(expected)
	})

	it('leaves classes that do not mean emphasis alone', () => {
		expect(
			md('<p>An <span class="smallcaps">acronym</span> and <span class="item">item</span>.</p>')
		).toBe('An acronym and item.')
	})

	it('cleans the messy-markup fixture chapter', async () => {
		const { readPackage } = await import('../../../src/formats/epub/package.js')
		const { SCENARIOS } = await import('../../helpers/epub.js')
		const html = readPackage(SCENARIOS.messyMarkup()).files.get('OEBPS/ch1.xhtml').toString()
		const { JSDOM } = await import('jsdom')
		const body = new JSDOM(html, {
			contentType: 'application/xhtml+xml'
		}).window.document.querySelector('body')

		expect(md(body)).toBe('# Chapter 1\n\nA *styled* paragraph.\n\nAnother one.\n\nClicked.')
	})
})

describe('XHTML input', () => {
	it('keeps self-closing anchors from swallowing the text after them', async () => {
		const { JSDOM } = await import('jsdom')
		const xhtml =
			'<html xmlns="http://www.w3.org/1999/xhtml"><body><p><a id="p5"/>Page five starts here.</p><div>Next block.</div></body></html>'
		const body = new JSDOM(xhtml, {
			contentType: 'application/xhtml+xml'
		}).window.document.querySelector('body')

		expect(md(body)).toBe('Page five starts here.\n\nNext block.')
	})
})
