import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { importBook, exportBook, detectFormat, getSupportedFormats } from '../src/formats/index.js'
import epubFormat from '../src/formats/epub/index.js'
import path from 'path'
import fs from 'fs'

// Mock the format modules
vi.mock('../src/formats/epub/index.js', () => ({
	default: {
		importBook: vi.fn().mockResolvedValue({
			metadata: { title: 'Test Book', author: 'Test Author' },
			contents: [{ title: 'Chapter 1', file: '01-chapter-1.md', content: '# Chapter 1' }],
			assets: []
		}),
		exportBook: vi.fn().mockResolvedValue('test-output.epub')
	}
}))

describe('Format Handlers', () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	describe('importBook', () => {
		it('should detect format and call the appropriate handler', async () => {
			const result = await importBook('test.epub')
			expect(epubFormat.importBook).toHaveBeenCalledWith('test.epub', {})
			expect(result).toHaveProperty('metadata.title', 'Test Book')
		})

		it('should pass options to the format handler', async () => {
			const options = { format: 'epub', extractAssets: true }
			await importBook('test.epub', options)
			expect(epubFormat.importBook).toHaveBeenCalledWith('test.epub', options)
		})

		it('should throw error for unsupported format', async () => {
			await expect(importBook('test.unknown')).rejects.toThrow('Unsupported format')
		})

		it('should use specified format over detected format', async () => {
			await importBook('test.txt', { format: 'epub' })
			expect(epubFormat.importBook).toHaveBeenCalledWith('test.txt', { format: 'epub' })
		})
	})

	describe('exportBook', () => {
		it('should detect format and call the appropriate handler', async () => {
			const book = {
				metadata: { title: 'Test Book' },
				contents: [],
				assets: []
			}

			const result = await exportBook(book, 'output.epub')
			expect(epubFormat.exportBook).toHaveBeenCalledWith(book, 'output.epub', {})
			expect(result).toBe('test-output.epub')
		})

		it('should pass options to the format handler', async () => {
			const book = { metadata: {}, contents: [], assets: [] }
			const options = { format: 'epub', pretty: true }

			await exportBook(book, 'output.epub', options)
			expect(epubFormat.exportBook).toHaveBeenCalledWith(book, 'output.epub', options)
		})

		it('should throw error for unsupported format', async () => {
			const book = { metadata: {}, contents: [], assets: [] }
			await expect(exportBook(book, 'output.xyz')).rejects.toThrow('Unsupported format')
		})
	})

	describe('detectFormat', () => {
		it('should detect epub format from file extension', () => {
			expect(detectFormat('book.epub')).toBe('epub')
			expect(detectFormat('/path/to/book.epub')).toBe('epub')
			expect(detectFormat('C:\\path\\to\\book.EPUB')).toBe('epub')
		})

		it('should detect markdown format from file extension', () => {
			expect(detectFormat('document.md')).toBe('markdown')
			expect(detectFormat('document.markdown')).toBe('markdown')
		})

		it('should detect pdf format from file extension', () => {
			expect(detectFormat('document.pdf')).toBe('pdf')
		})

		it('should return null for unknown formats', () => {
			expect(detectFormat('document.xyz')).toBeNull()
			expect(detectFormat('document')).toBeNull()
		})
	})

	describe('getSupportedFormats', () => {
		it('should return all format keys when no operation specified', () => {
			const formats = getSupportedFormats()
			expect(formats).toContain('epub')
		})

		it('should return formats supporting import', () => {
			const formats = getSupportedFormats('import')
			expect(formats).toContain('epub')
		})

		it('should return formats supporting export', () => {
			const formats = getSupportedFormats('export')
			expect(formats).toContain('epub')
		})
	})
})
