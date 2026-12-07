import { describe, it, expect } from 'vitest'
import path from 'path'
import { importBook } from '../../../src/formats/index.js'

const MINIMAL = path.join('spec', 'fixtures', 'extract', 'minimal.epub')

describe('importing a real EPUB (no mocks)', () => {
	it('reads the package metadata and every chapter in reading order', async () => {
		const book = await importBook(MINIMAL)

		expect(book.metadata).toEqual(
			expect.objectContaining({ title: 'Test Book', author: 'John Doe', language: 'en' })
		)
		expect(book.contents).toHaveLength(6)
	})
})
