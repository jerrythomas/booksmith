import { describe, it, expect } from 'vitest'
import {
	READING_KEY,
	readSettings,
	saveChoice,
	settingsAttributes,
	bookReading
} from '../../src/formats/site/reading.js'
import { shellProps } from '../../src/formats/site/page.js'

/** A localStorage stand-in. */
function memoryStorage(entries = {}) {
	const data = new Map(Object.entries(entries))
	return {
		getItem: (key) => (data.has(key) ? data.get(key) : null),
		setItem: (key, value) => data.set(key, String(value)),
		data
	}
}

const blocked = {
	getItem: () => {
		throw new Error('blocked')
	},
	setItem: () => {
		throw new Error('blocked')
	}
}

const stored = (choices) => memoryStorage({ [READING_KEY]: JSON.stringify(choices) })

describe('reading settings', () => {
	it('start from the defaults, with the theme following the system', () => {
		expect(readSettings({ storage: memoryStorage(), systemDark: false })).toEqual({
			theme: 'light',
			layout: 'scroll',
			size: 3,
			measure: 'medium',
			face: 'sans'
		})
		expect(readSettings({ storage: memoryStorage(), systemDark: true }).theme).toBe('dark')
	})

	it("take the book's defaults where the reader has chosen nothing", () => {
		const settings = readSettings({
			storage: stored({ size: 5 }),
			book: { face: 'serif', layout: 'page', theme: 'sepia', size: 2 },
			systemDark: true
		})

		expect(settings).toEqual({
			theme: 'sepia',
			layout: 'page',
			size: 5,
			measure: 'medium',
			face: 'serif'
		})
	})

	it("let the reader's choices win over the book's", () => {
		const settings = readSettings({
			storage: stored({ face: 'sans', theme: 'dark' }),
			book: { face: 'serif', theme: 'sepia' }
		})

		expect(settings.face).toBe('sans')
		expect(settings.theme).toBe('dark')
	})

	it('ignore stored values that are not valid, field by field', () => {
		const settings = readSettings({
			storage: stored({ size: 9, layout: 'columns', theme: '<script>', measure: 'wide' }),
			systemDark: false
		})

		expect(settings).toEqual({
			theme: 'light',
			layout: 'scroll',
			size: 3,
			measure: 'wide',
			face: 'sans'
		})
	})

	it('fall back to the defaults when storage is unreadable or blocked', () => {
		const corrupt = memoryStorage({ [READING_KEY]: '{not json' })

		expect(readSettings({ storage: corrupt }).layout).toBe('scroll')
		expect(readSettings({ storage: blocked }).layout).toBe('scroll')
	})

	it('carry over an earlier dark-mode choice', () => {
		const storage = memoryStorage({ 'booksmith-theme': JSON.stringify({ mode: 'dark' }) })

		expect(readSettings({ storage, systemDark: false }).theme).toBe('dark')
	})

	it('remember only what the reader chose, merged with earlier choices', () => {
		const storage = stored({ size: 4 })

		saveChoice(storage, { theme: 'sepia' })

		expect(JSON.parse(storage.data.get(READING_KEY))).toEqual({ size: 4, theme: 'sepia' })
		expect(() => saveChoice(blocked, { theme: 'sepia' })).not.toThrow()
		expect(() => saveChoice(storage, { theme: 'neon' })).not.toThrow()
		expect(JSON.parse(storage.data.get(READING_KEY)).theme).toBe('sepia')
	})
})

describe('reading attributes', () => {
	it('map each theme onto a Rokkit mode and skin', () => {
		const base = { layout: 'spread', size: 4, measure: 'narrow', face: 'serif' }

		expect(settingsAttributes({ ...base, theme: 'sepia' })).toEqual({
			mode: 'light',
			skin: 'sepia',
			layout: 'spread',
			size: '4',
			measure: 'narrow',
			face: 'serif'
		})
		expect(settingsAttributes({ ...base, theme: 'dark' })).toMatchObject({
			mode: 'dark',
			skin: 'default'
		})
		expect(settingsAttributes({ ...base, theme: 'light' })).toMatchObject({
			mode: 'light',
			skin: 'default'
		})
	})
})

describe("a book's reading defaults", () => {
	it('keep only known settings with valid values', () => {
		expect(bookReading({ face: 'serif', layout: 'nope', size: 2, colour: 'red' })).toEqual({
			face: 'serif',
			size: 2
		})
		expect(bookReading(undefined)).toEqual({})
		expect(bookReading('serif')).toEqual({})
	})

	it('reach the page through the shell props', () => {
		const book = {
			metadata: { title: 'Novel' },
			config: { reading: { face: 'serif', theme: 'sepia', script: 'x' } },
			nav: []
		}
		const item = { id: 'one', file: 'one.md', title: 'One' }

		expect(shellProps(book, item, { html: '', headings: [] }).site.reading).toEqual({
			face: 'serif',
			theme: 'sepia'
		})
	})
})
