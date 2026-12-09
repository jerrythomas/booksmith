import { describe, it, expect } from 'vitest'
import { JSDOM } from 'jsdom'
import { createRenderer } from '../../src/render/pipeline.js'

const dom = (html) => new JSDOM(html).window.document

/** Renders Markdown (and optional in-memory assets) for the site target. */
function render(content, assets = []) {
	const book = { contents: [{ id: 'a', file: 'a.md', content }], assets }
	return createRenderer({ target: 'site', book }).render(book.contents[0]).html
}

const MALICIOUS_SVG = `<?xml version="1.0"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
     viewBox="0 0 100 40" onload="alert('svg-onload')">
  <script>alert('svg-script')</script>
  <style>rect { fill: url(https://evil.example/leak) }</style>
  <defs><linearGradient id="g"><stop offset="0" stop-color="#fff"/></linearGradient></defs>
  <rect x="1" y="1" width="98" height="38" fill="url(#g)" stroke="#335" onclick="alert('click')"/>
  <text x="50" y="25" text-anchor="middle">Ledger</text>
  <foreignObject width="10" height="10"><iframe src="https://evil.example"></iframe></foreignObject>
  <use href="https://evil.example/sprite.svg#x"/>
  <use href="#g"/>
  <a href="javascript:alert('svg-link')"><text>click</text></a>
</svg>`

describe('sanitised output', () => {
	describe('raw HTML in Markdown', () => {
		it('removes script elements and their content', () => {
			const html = render('Hello\n\n<script>alert(1)</script>\n\nWorld')
			expect(html).not.toMatch(/<script|alert\(1\)/)
			expect(html).toContain('World')
		})

		it('removes event handler attributes', () => {
			const html = render('<img src="x.png" onerror="alert(1)"> <b onmouseover="alert(2)">bold</b>')
			expect(html).not.toMatch(/onerror|onmouseover|alert/)
			expect(html).toContain('<b>bold</b>')
		})

		it('removes javascript: and data: URLs', () => {
			const html = render(
				'[md](javascript:alert(1)) <a href="javascript:alert(2)">html</a> <img src="data:text/html,x">'
			)
			expect(html).not.toMatch(/javascript:|data:/)
		})

		it('keeps safe raw HTML', () => {
			const html = render('<details><summary>More</summary>Hidden text</details> <kbd>Ctrl</kbd>')
			expect(dom(html).querySelector('details summary').textContent).toBe('More')
			expect(html).toContain('<kbd>Ctrl</kbd>')
		})

		it('keeps safe SVG written inline in Markdown but strips its handlers', () => {
			const html = render(
				'<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" onclick="alert(1)"/></svg>'
			)
			expect(dom(html).querySelector('svg circle').getAttribute('r')).toBe('4')
			expect(html).not.toContain('onclick')
		})
	})

	describe('inline SVG files', () => {
		const html = render('![Diagram](d.svg){inline}', [{ file: 'd.svg', content: MALICIOUS_SVG }])
		const svg = dom(html).querySelector('svg')

		it('keeps the drawing', () => {
			expect(svg.querySelector('rect').getAttribute('width')).toBe('98')
			expect(svg.querySelector('text').textContent).toBe('Ledger')
			expect(svg.querySelector('linearGradient stop')).not.toBeNull()
			expect(svg.getAttribute('aria-label')).toBe('Diagram')
		})

		it('removes scripts, styles, handlers and foreign content', () => {
			expect(html).not.toMatch(/<script|<style|onload|onclick|<foreignObject|<iframe|alert/)
		})

		it('removes external references and javascript links', () => {
			expect(html).not.toMatch(/evil\.example|javascript:/)
		})

		it('keeps internal references pointing at the (prefixed) ids they name', () => {
			const gradient = svg.querySelector('linearGradient').getAttribute('id')

			expect(gradient).toMatch(/^user-content-/)
			expect(svg.querySelector('rect').getAttribute('fill')).toBe(`url(#${gradient})`)
			expect(
				Array.from(svg.querySelectorAll('use')).map((use) => use.getAttribute('href'))
			).toEqual([null, `#${gradient}`])
		})

		it('gives each inline SVG on a page its own id prefix', () => {
			const twice = render('![A](d.svg){inline}\n\n![B](d.svg){inline}', [
				{ file: 'd.svg', content: MALICIOUS_SVG }
			])
			const ids = Array.from(dom(twice).querySelectorAll('linearGradient')).map((g) => g.id)

			expect(new Set(ids).size).toBe(2)
		})
	})

	describe('ids', () => {
		it('prefixes user-written ids but not generated heading ids', () => {
			const html = render('## Real heading\n\n<div id="location">x</div>')
			expect(html).toContain('<h2 id="real-heading">')
			expect(html).toContain('id="user-content-location"')
		})

		it('keeps footnote links pointing at their targets', () => {
			const doc = dom(render('Text[^1]\n\n[^1]: Note'))
			const ref = doc.querySelector('sup a')
			const target = doc.getElementById(ref.getAttribute('href').slice(1))
			expect(target).not.toBeNull()
		})

		it('points same-page links at user-written ids after prefixing them', () => {
			const doc = dom(render('[jump](#location)\n\n<div id="location">x</div>'))
			expect(doc.querySelector('a').getAttribute('href')).toBe('#user-content-location')
		})
	})
})
