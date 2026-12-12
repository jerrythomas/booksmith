import { describe, it, expect } from 'vitest'
import { confineStyles } from '../../../src/formats/site/styles.js'

const FILE = 'assets/Styles/main.css'
/** The confined CSS with whitespace collapsed, for compact expectations. */
const confine = (css, file = FILE) => confineStyles(css, file).replace(/\s+/g, ' ').trim()

describe('confining a book stylesheet to the article', () => {
	it('prefixes every selector with the article class', () => {
		expect(confine('p { text-indent: 1em }')).toBe('.booksmith-book p { text-indent: 1em }')
		expect(confine('h1, h2.title { color: navy }')).toBe(
			'.booksmith-book h1, .booksmith-book h2.title { color: navy }'
		)
		expect(confine('* { margin: 0 }')).toBe('.booksmith-book * { margin: 0 }')
	})

	it('applies html, body and :root rules to the article itself', () => {
		expect(confine('body { font-family: "Book Serif" }')).toBe(
			'.booksmith-book { font-family: "Book Serif" }'
		)
		expect(confine('html body p { margin: 0 }')).toBe('.booksmith-book p { margin: 0 }')
		expect(confine('body.calibre > div { padding: 0 }')).toBe(
			'.booksmith-book > div { padding: 0 }'
		)
		expect(confine(':root { color: black }')).toBe('.booksmith-book { color: black }')
		// a custom element whose name starts with body is not the body
		expect(confine('body-text { color: red }')).toBe('.booksmith-book body-text { color: red }')
	})

	it('confines rules inside media queries but leaves keyframes alone', () => {
		expect(confine('@media (max-width: 40em) { p { margin: 0 } }')).toBe(
			'@media (max-width: 40em) { .booksmith-book p { margin: 0 } }'
		)
		expect(confine('@keyframes fade { from { opacity: 0 } to { opacity: 1 } }')).toBe(
			'@keyframes fade { from { opacity: 0 } to { opacity: 1 } }'
		)
	})

	it('points relative urls at the book files on the site', () => {
		expect(
			confine('@font-face { font-family: Book; src: url(../Fonts/book.ttf) format("truetype") }')
		).toBe('@font-face { font-family: Book; src: url("/assets/Fonts/book.ttf") format("truetype") }')
		expect(confine("p { background: url('paper.png#x') }")).toBe(
			'.booksmith-book p { background: url("/assets/Styles/paper.png#x") }'
		)
		expect(confine('p { background: url(data:image/png;base64,AAAA) }')).toBe(
			'.booksmith-book p { background: url(data:image/png;base64,AAAA) }'
		)
	})

	it('drops anything that would load from outside the book', () => {
		const css = [
			'@import url("https://example.com/remote.css");',
			'@import "local.css";',
			'p { color: red; background: url(https://example.com/track.png) }',
			'h1 { background: url(//example.com/x.png); color: blue }',
			'h2 { background: url(../../../../etc/secret.png); color: green }',
			'h3 { background: url(/root.png); color: gray }'
		].join('\n')

		expect(confine(css)).toBe(
			'.booksmith-book p { color: red } .booksmith-book h1 { color: blue } .booksmith-book h2 { color: green } .booksmith-book h3 { color: gray }'
		)
	})

	it('drops rules for the printed page and the charset', () => {
		expect(confine('@charset "utf-8"; @page { margin: 1in } p { margin: 0 }')).toBe(
			'.booksmith-book p { margin: 0 }'
		)
	})

	it('throws on CSS it cannot parse', () => {
		expect(() => confineStyles('p { color: red', FILE)).toThrow()
	})
})
