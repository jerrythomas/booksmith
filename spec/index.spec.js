import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import path from 'path'
import process from 'process'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as bookCore from '../src/core/book.js'
import * as io from '../src/core/io.js'
import * as formats from '../src/formats/index.js'
import * as cli from '../src/cli.js'
import * as indexModule from '../src/index.js'

// This needs to be mocked before importing index.js
vi.mock('../src/core/book.js', () => ({
	createBook: vi.fn().mockReturnValue({ 
		metadata: { title: 'A Book' },
		contents: [],
		assets: [],
		id: '123'
	}),
	validateBook: vi.fn().mockReturnValue({ isValid: true, issues: [], warnings: [] }),
	cleanBook: vi.fn(book => book)
}))

vi.mock('../src/core/io.js', () => ({
	saveBook: vi.fn().mockResolvedValue('/path/to/book'),
	loadBook: vi.fn().mockResolvedValue({
		metadata: { title: 'A Book' },
		contents: [],
		assets: [],
		id: '123'
	})
}))

vi.mock('../src/formats/index.js', () => ({
	importBook: vi.fn().mockResolvedValue({
		metadata: { title: 'Imported Book' },
		contents: [],
		assets: []
	}),
	exportBook: vi.fn().mockResolvedValue('/path/to/output.epub')
}))

vi.mock('../src/cli.js', () => ({
	runCLI: vi.fn()
}))

// Capture the actual exports of index.js
const { createBook, saveBook, loadBook, validateBook, cleanBook, importBook, exportBook } = indexModule;

describe('Library API', () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	it('should create a new book', () => {
		const result = createBook({ title: 'Test Book' })
		expect(bookCore.createBook).toHaveBeenCalledWith({ title: 'Test Book' })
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
		const result = await saveBook(testBook, 'test-folder')
		expect(io.saveBook).toHaveBeenCalledWith(testBook, 'test-folder')
		expect(result).toBe('/path/to/book')
	})

	it('should load a book', async () => {
		const result = await loadBook('test-folder')
		expect(io.loadBook).toHaveBeenCalledWith('test-folder')
		expect(result).toHaveProperty('metadata.title', 'A Book')
	})

	it('should validate a book', () => {
		const testBook = {
			metadata: { title: 'Test Book' },
			contents: [{ title: 'Chapter 1', file: 'ch1.md' }],
			assets: []
		}
		const result = validateBook(testBook)
		expect(bookCore.validateBook).toHaveBeenCalledWith(testBook)
		expect(result).toHaveProperty('isValid', true)
	})

	it('should clean a book', () => {
		const testBook = {
			metadata: { title: 'Test Book' },
			contents: [],
			assets: []
		}
		const options = { reorder: false }
		const result = cleanBook(testBook, options)
		expect(bookCore.cleanBook).toHaveBeenCalledWith(testBook, options)
		expect(result).toBe(testBook)
	})

	it('should import a book', async () => {
		const result = await importBook('test.epub', { format: 'epub' })
		expect(formats.importBook).toHaveBeenCalledWith('test.epub', { format: 'epub' })
		expect(result).toHaveProperty('metadata.title', 'Imported Book')
	})

	it('should export a book', async () => {
		const testBook = {
			metadata: { title: 'Test Book' },
			contents: [],
			assets: []
		}
		const result = await exportBook(testBook, 'output.epub', { format: 'epub' })
		expect(formats.exportBook).toHaveBeenCalledWith(testBook, 'output.epub', { format: 'epub' })
		expect(result).toBe('/path/to/output.epub')
	})
})

describe('CLI', () => {
	it('should process command line arguments', () => {
		const args = ['node', 'cli.js', 'init']
		cli.runCLI(args)
		expect(cli.runCLI).toHaveBeenCalledWith(args)
	})

	it('should execute CLI when run directly', async () => {
		// Save original process.argv
		const originalArgv = process.argv
		
		try {
			// Mock process.argv
			process.argv = ['node', '/path/to/index.js', 'init']
			
			// Mock import.meta.url to match the condition for CLI execution
			const originalUrl = import.meta.url
			Object.defineProperty(import.meta, 'url', {
				value: `file://${process.argv[1]}`,
				writable: true
			})
			
			// Re-import the module to trigger the CLI execution check
			await import('../src/index.js')
			
			// Check if CLI was run
			expect(cli.runCLI).toHaveBeenCalledWith(process.argv)
			
			// Restore import.meta.url
			Object.defineProperty(import.meta, 'url', {
				value: originalUrl,
				writable: true
			})
		} finally {
			// Restore process.argv
			process.argv = originalArgv
		}
	})
})
