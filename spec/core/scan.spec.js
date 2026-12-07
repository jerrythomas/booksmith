import { describe, it, expect } from 'vitest'
import path from 'path'
import { loadBook } from '../../src/core/io.js'

const MINIMAL = path.join('spec', 'fixtures', 'minimal')

describe('loading a book folder', () => {
	it('records the absolute source folder on the book', async () => {
		const book = await loadBook(MINIMAL)
		expect(book.source).toBe(path.resolve(MINIMAL))
	})

	it('orders contents by their numeric prefixes', async () => {
		const book = await loadBook(MINIMAL)
		expect(book.contents.map((item) => item.file)).toEqual([
			'contents/01-preface.md',
			'contents/02-introduction.md',
			'contents/03-chapters/03-chapter-1.md',
			'contents/03-chapters/03-chapter-2.md',
			'contents/03-chapters/03-chapter-3.md',
			'contents/04-afterword.md'
		])
	})

	it('lists non-Markdown files as assets with their media type', async () => {
		const book = await loadBook(MINIMAL)
		expect(book.assets).toEqual([expect.objectContaining({ file: 'style.css', type: 'text/css' })])
	})
})
