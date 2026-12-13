import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import { JSDOM } from 'jsdom'
import {
	READING_KEY,
	prepaintScript,
	readSettings,
	settingsAttributes
} from '../../src/formats/site/reading.js'
import { pageDocument } from '../../src/formats/site/page.js'

const ATTRIBUTES = ['mode', 'skin', 'layout', 'size', 'measure', 'face']

/**
 * Loads a page whose head runs the pre-paint script, as a browser would, and returns the <html>
 * attributes it set.
 *
 * @param {{ stored?: Object, legacy?: Object, book?: Object, systemDark?: boolean,
 *   blocked?: boolean }} setup - Storage contents, book defaults, system preference
 */
function prepaint({ stored, legacy, book, systemDark = false, blocked = false }) {
	const attribute = book ? ` data-book-reading='${JSON.stringify(book)}'` : ''
	const html = `<!doctype html><html${attribute}><head><script>${prepaintScript()}</script></head><body></body></html>`
	const dom = new JSDOM(html, {
		url: 'http://localhost/',
		runScripts: 'dangerously',
		beforeParse(window) {
			if (stored) window.localStorage.setItem(READING_KEY, JSON.stringify(stored))
			if (legacy) window.localStorage.setItem('booksmith-theme', JSON.stringify(legacy))
			window.matchMedia = (query) => ({ matches: systemDark && query.includes('dark') })
			if (blocked)
				Object.defineProperty(window, 'localStorage', {
					get() {
						throw new Error('blocked')
					}
				})
		}
	})
	const data = dom.window.document.documentElement.dataset
	return Object.fromEntries(ATTRIBUTES.map((name) => [name, data[name]]))
}

/** What the settings model says the attributes should be for the same setup. */
function expected({ stored, legacy, book, systemDark = false }) {
	const entries = {
		...(stored ? { [READING_KEY]: JSON.stringify(stored) } : {}),
		...(legacy ? { 'booksmith-theme': JSON.stringify(legacy) } : {})
	}
	const storage = { getItem: (key) => entries[key] ?? null }
	return settingsAttributes(readSettings({ storage, book, systemDark }))
}

const CASES = {
	'nothing chosen, light system': {},
	'nothing chosen, dark system': { systemDark: true },
	'reader chose sepia and large serif': { stored: { theme: 'sepia', size: 5, face: 'serif' } },
	'book defaults only': { book: { layout: 'spread', face: 'serif', theme: 'sepia' } },
	'reader over book': { book: { face: 'serif', theme: 'sepia' }, stored: { face: 'sans' } },
	'invalid stored values': { stored: { size: 12, layout: 'grid', theme: 'neon' } },
	'earlier dark-mode choice': { legacy: { mode: 'dark' } },
	'invalid book defaults': { book: { layout: 'grid', size: '5' } }
}

describe('pre-paint reading attributes', () => {
	for (const [name, setup] of Object.entries(CASES)) {
		it(`match the settings model: ${name}`, () => {
			expect(prepaint(setup)).toEqual(expected(setup))
		})
	}

	it('still apply the defaults when storage is blocked', () => {
		expect(prepaint({ blocked: true, book: { face: 'serif' } })).toEqual(
			expected({ book: { face: 'serif' } })
		)
	})
})

describe('pages carry the pre-paint inputs', () => {
	const props = {
		site: { title: 'Novel', home: '/', reading: { face: 'serif', theme: 'sepia' } },
		page: { id: 'one', title: 'One', route: '/one/' },
		html: ''
	}

	it("put the book's reading defaults on <html>, safely quoted", () => {
		const html = pageDocument(
			{ ...props, site: { ...props.site, reading: { face: "se'rif<" } } },
			{ head: '', body: '' }
		)
		const doc = new JSDOM(html).window.document

		expect(JSON.parse(doc.documentElement.getAttribute('data-book-reading'))).toEqual({
			face: "se'rif<"
		})
	})

	it('ship the pre-paint script in theme.js, which runs without errors', () => {
		const theme = fs.readFileSync(path.resolve('src', 'assets', 'viewer', 'theme.js'), 'utf8')
		const errors = []
		const dom = new JSDOM(`<!doctype html><html><head><script>${theme}</script></head></html>`, {
			url: 'http://localhost/',
			runScripts: 'dangerously',
			beforeParse(window) {
				window.localStorage.setItem(READING_KEY, JSON.stringify({ theme: 'sepia' }))
				window.matchMedia = () => ({ matches: false, addEventListener() {} })
				window.addEventListener('error', (event) => errors.push(event.message))
			}
		})

		expect(theme).toContain(prepaintScript())
		expect(errors).toEqual([])
		expect(dom.window.document.documentElement.dataset.skin).toBe('sepia')
	})
})
