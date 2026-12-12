/* eslint-disable no-console */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import * as bookCore from '../src/core/book.js'
import * as io from '../src/core/io.js'
import * as path from 'path'
import * as formats from '../src/formats/index.js'

// Mock the module dependencies before importing CLI
vi.mock('../src/core/book.js')
vi.mock('../src/core/io.js')
vi.mock('../src/formats/index.js')

describe('CLI Module', () => {
	let consoleLogSpy
	let consoleErrorSpy
	let originalArgv = process.argv

	beforeEach(() => {
		// Store original process.argv
		originalArgv = process.argv

		vi.resetAllMocks()
		vi.resetModules() // Ensures fresh import of CLI module for each test
		consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
		consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

		// Mock the core module functions with appropriate implementations
		bookCore.createBook.mockReturnValue({
			metadata: { title: 'New Book' },
			contents: [],
			assets: []
		})

		io.saveBook.mockResolvedValue('/path/to/book')
		io.loadBook.mockResolvedValue({
			metadata: { title: 'Loaded Book' },
			contents: [],
			assets: []
		})

		formats.importBook.mockResolvedValue({
			metadata: { title: 'Imported Book' },
			contents: [],
			assets: []
		})

		formats.exportBook.mockResolvedValue('/path/to/exported.epub')

		bookCore.validateBook.mockReturnValue({
			isValid: true,
			issues: [],
			warnings: []
		})

		bookCore.cleanBook.mockImplementation((book) => book)

		formats.getSupportedFormats.mockImplementation((type) => {
			if (type === 'import') return ['epub', 'markdown']
			if (type === 'export') return ['epub']
			return ['epub', 'markdown']
		})
	})

	afterEach(() => {
		consoleLogSpy.mockRestore()
		consoleErrorSpy.mockRestore()

		// Restore original process.argv
		process.argv = originalArgv

		// Reset modules to ensure a fresh import each time
		vi.resetModules()
	})

	describe('init command', () => {
		it('should create and save a new book', async () => {
			// Directly invoke the CLI handler that would be called for the init command
			process.argv = ['node', 'src/cli.js', 'init', '--folder', './my-book']

			const { runCLI } = await import('../src/cli.js')
			const exitCode = await runCLI(process.argv)
			expect(exitCode).toBe(0)
			const folder = path.resolve('./my-book')
			// Check that the appropriate functions were called
			expect(bookCore.createBook).toHaveBeenCalled()
			expect(io.saveBook).toHaveBeenCalledWith(
				expect.objectContaining({
					metadata: expect.any(Object),
					contents: expect.any(Array),
					assets: expect.any(Array)
				}),
				folder
			)
			expect(console.log).toHaveBeenCalledWith(expect.stringContaining('my-book'))
		})
	})

	describe('import command', () => {
		it('should import a book and save it', async () => {
			// Directly invoke the CLI handler
			process.argv = [
				'node',
				'src/cli.js',
				'import',
				'--source',
				'book.epub',
				'--output',
				'./output'
			]

			const { runCLI } = await import('../src/cli.js')
			const exitCode = await runCLI(process.argv)
			expect(exitCode).toBe(0)

			expect(formats.importBook).toHaveBeenCalledWith('book.epub', expect.any(Object))
			expect(formats.writeImportedBook).toHaveBeenCalledWith(
				expect.objectContaining({
					metadata: expect.any(Object)
				}),
				'./output',
				{ force: false }
			)
			expect(console.log).toHaveBeenCalledWith(expect.stringMatching(/^Imported .* to \.\/output$/))
		})

		it('passes --styles to the importer', async () => {
			process.argv = ['node', 'src/cli.js', 'import', '--source', 'book.epub', '--styles']

			const { runCLI } = await import('../src/cli.js')
			expect(await runCLI(process.argv)).toBe(0)

			expect(formats.importBook).toHaveBeenCalledWith(
				'book.epub',
				expect.objectContaining({ styles: true })
			)
		})

		it('should handle import errors', async () => {
			// Make importBook throw an error for this test
			formats.importBook.mockRejectedValueOnce(new Error('Import failed'))

			// Mock process.exit to prevent test termination
			const processExitSpy = vi.spyOn(process, 'exit').mockImplementation(() => {})

			process.argv = ['node', 'src/cli.js', 'import', '--source', 'invalid.epub']

			const { runCLI } = await import('../src/cli.js')
			const exitCode = await runCLI(process.argv)

			expect(console.error).toHaveBeenCalledWith('Error: Import failed')
			expect(exitCode).toBe(1)

			processExitSpy.mockRestore()
		})
	})

	describe('export command', () => {
		it('should export a book to target format', async () => {
			process.argv = [
				'node',
				'src/cli.js',
				'export',
				'--source',
				'./my-book',
				'--output',
				'output.epub',
				'--format',
				'epub'
			]

			const { runCLI } = await import('../src/cli.js')
			const exitCode = await runCLI(process.argv)
			expect(exitCode).toBe(0)

			expect(io.loadBook).toHaveBeenCalledWith('./my-book')
			expect(formats.exportBook).toHaveBeenCalledWith(
				expect.any(Object),
				'output.epub',
				expect.objectContaining({ format: 'epub' })
			)
			expect(console.log).toHaveBeenCalledWith(expect.stringContaining('exported'))
		})

		it('should derive format from output file extension', async () => {
			process.argv = [
				'node',
				'src/cli.js',
				'export',
				'--source',
				'./my-book',
				'--output',
				'output.epub'
			]

			const { runCLI } = await import('../src/cli.js')
			const exitCode = await runCLI(process.argv)
			expect(exitCode).toBe(0)

			expect(formats.exportBook).toHaveBeenCalledWith(
				expect.any(Object),
				'output.epub',
				expect.objectContaining({ format: 'epub' })
			)
		})
	})

	describe('export error cases', () => {
		it('should require either output file or format', async () => {
			// Mock process.exit to prevent test termination
			const processExitSpy = vi.spyOn(process, 'exit').mockImplementation(() => {})

			// Set up CLI with insufficient options
			process.argv = ['node', 'src/cli.js', 'export', '--source', './my-book']

			const { runCLI } = await import('../src/cli.js')
			const exitCode = await runCLI(process.argv)

			// Verify error handling
			expect(console.error).toHaveBeenCalledWith(
				'Error: Either output file or format must be specified'
			)
			expect(exitCode).toBe(1)

			processExitSpy.mockRestore()
		})
	})

	describe('validate command', () => {
		it('should validate a book and show results', async () => {
			// Setup mocks
			const loadedBook = { metadata: { title: 'Test Book' } }
			io.loadBook.mockResolvedValue(loadedBook)

			// Set up CLI command
			process.argv = ['node', 'src/cli.js', 'validate', '--source', './my-book']

			const { runCLI } = await import('../src/cli.js')
			const exitCode = await runCLI(process.argv)
			expect(exitCode).toBe(0)

			// Verify command execution
			expect(io.loadBook).toHaveBeenCalledWith('./my-book')
			expect(bookCore.validateBook).toHaveBeenCalledWith(loadedBook)
			expect(console.log).toHaveBeenCalledWith(expect.stringContaining('valid'))
		})

		it('should display validation issues', async () => {
			// Setup mocks for invalid book
			const loadedBook = { metadata: {} }
			io.loadBook.mockResolvedValue(loadedBook)
			bookCore.validateBook.mockReturnValue({
				isValid: false,
				issues: [{ message: 'Missing title' }],
				warnings: [{ message: 'Minor issue' }]
			})

			// Set up CLI command
			process.argv = ['node', 'src/cli.js', 'validate', '--source', './my-book']

			const { runCLI } = await import('../src/cli.js')
			const exitCode = await runCLI(process.argv)

			// Verify issues are displayed
			expect(console.log).toHaveBeenCalledWith(expect.stringContaining('failed'))
			expect(console.log).toHaveBeenCalledWith(expect.stringContaining('Warnings'))
			expect(console.log).toHaveBeenCalledWith('- Missing title')
			expect(exitCode).toBe(1)
		})
	})

	describe('clean command', () => {
		it('should clean a book and save the result', async () => {
			// Setup mocks
			const loadedBook = { metadata: { title: 'Test Book' } }
			const cleanedBook = { metadata: { title: 'Cleaned Book' } }
			io.loadBook.mockResolvedValue(loadedBook)
			bookCore.cleanBook.mockReturnValue(cleanedBook)

			// Set up CLI command
			process.argv = [
				'node',
				'src/cli.js',
				'clean',
				'--source',
				'./my-book',
				'--output',
				'./cleaned-book'
			]

			const { runCLI } = await import('../src/cli.js')
			const exitCode = await runCLI(process.argv)
			expect(exitCode).toBe(0)

			// Verify command execution
			expect(io.loadBook).toHaveBeenCalledWith('./my-book')
			expect(bookCore.cleanBook).toHaveBeenCalledWith(loadedBook)
			expect(io.saveBook).toHaveBeenCalledWith(cleanedBook, './cleaned-book')
			expect(console.log).toHaveBeenCalledWith(expect.stringContaining('saved to'))
		})

		it('should clean a book in place when no output specified', async () => {
			// Setup mocks
			const loadedBook = { metadata: { title: 'Test Book' } }
			const cleanedBook = { metadata: { title: 'Cleaned Book' } }
			io.loadBook.mockResolvedValue(loadedBook)
			bookCore.cleanBook.mockReturnValue(cleanedBook)

			// Set up CLI command
			process.argv = ['node', 'src/cli.js', 'clean', '--source', './my-book']

			const { runCLI } = await import('../src/cli.js')
			const exitCode = await runCLI(process.argv)
			expect(exitCode).toBe(0)

			// Verify command execution for in-place cleaning
			expect(io.saveBook).toHaveBeenCalledWith(cleanedBook, './my-book')
			expect(console.log).toHaveBeenCalledWith(expect.stringContaining('in place'))
		})
	})

	describe('formats command', () => {
		it('should list supported formats', async () => {
			// Setup mocks
			formats.getSupportedFormats.mockImplementation((type) => {
				if (type === 'import') return ['epub', 'markdown']
				if (type === 'export') return ['epub', 'gitbook']
				return ['epub', 'markdown', 'gitbook']
			})

			// Set up CLI command
			process.argv = ['node', 'src/cli.js', 'formats']
			const { runCLI } = await import('../src/cli.js')
			const exitCode = await runCLI(process.argv)
			expect(exitCode).toBe(0)

			// Verify command execution
			expect(formats.getSupportedFormats).toHaveBeenCalledWith('import')
			expect(formats.getSupportedFormats).toHaveBeenCalledWith('export')
			expect(console.log).toHaveBeenCalledWith(expect.stringContaining('Supported formats'))
		})
	})
})
