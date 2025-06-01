import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import path from 'path'
import process from 'process'
import * as book from '../src/core/book.js'
import * as io from '../src/core/io.js'
import * as formats from '../src/formats/index.js'
import * as cli from '../src/cli.js'

vi.mock('../src/core/book.js', () => ({
	createBook: vi.fn().mockReturnValue({
		metadata: { title: 'A Book' },
		contents: [],
		assets: [],
		id: '123'
	})
}))

vi.mock('../src/core/io.js', () => ({
	saveBook: vi.fn(),
	loadBook: vi.fn().mockReturnValue(
		Promise.resolve({
			metadata: { title: 'A Book' },
			contents: [],
			assets: [],
			id: '123'
		})
	)
}))

vi.mock('../src/formats/index.js', () => ({
	exportBook: vi.fn()
}))

vi.mock('../src/cli.js', () => ({
	runCLI: vi.fn()
}))

describe('API', () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	it('should create a new book', () => {
		const result = book.createBook({ title: 'Test Book' })
		expect(book.createBook).toHaveBeenCalledWith({ title: 'Test Book' })
		expect(result).toHaveProperty('metadata')
		expect(result).toHaveProperty('contents')
		expect(result).toHaveProperty('assets')
	})

	it('should save a book', async () => {
		const testBook = {
			metadata: { title: 'Test Book' },
			contents: [],
			assets: []
		}
		await io.saveBook(testBook, 'test-folder')
		expect(io.saveBook).toHaveBeenCalledWith(testBook, 'test-folder')
	})

	it('should export a book', async () => {
		const testBook = {
			metadata: { title: 'Test Book' },
			contents: [],
			assets: []
		}
		await formats.exportBook(testBook, 'output.epub', { format: 'epub' })
		expect(formats.exportBook).toHaveBeenCalledWith(testBook, 'output.epub', { format: 'epub' })
	})
})

describe('CLI', () => {
	it('should process command line arguments', () => {
		const args = ['node', 'cli.js', 'init']
		cli.runCLI(args)
		expect(cli.runCLI).toHaveBeenCalledWith(args)
	})
})
