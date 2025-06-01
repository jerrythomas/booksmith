import { describe, it, expect, vi, beforeEach } from 'vitest'
import epubModule from '../../../src/formats/epub/index.js'
import * as epubImport from '../../../src/formats/epub/import.js'
import * as epubExport from '../../../src/formats/epub/export.js'

// Mock the import and export functions
vi.mock('../../../src/formats/epub/import.js', () => ({
  importEpub: vi.fn().mockResolvedValue({
    metadata: { title: 'Imported EPUB' },
    contents: [],
    assets: []
  })
}))

vi.mock('../../../src/formats/epub/export.js', () => ({
  exportEpub: vi.fn().mockResolvedValue('/path/to/exported.epub')
}))

describe('EPUB Format Module', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('importBook', () => {
    it('should call importEpub with correct arguments', async () => {
      const source = 'test.epub'
      const options = { extractAssets: true }

      const result = await epubModule.importBook(source, options)

      expect(epubImport.importEpub).toHaveBeenCalledWith(source, options)
      expect(result).toEqual({
        metadata: { title: 'Imported EPUB' },
        contents: [],
        assets: []
      })
    })

    it('should work with default options', async () => {
      const source = 'test.epub'

      await epubModule.importBook(source)

      expect(epubImport.importEpub).toHaveBeenCalledWith(source, {})
    })

    it('should pass through any errors from importEpub', async () => {
      const error = new Error('Import failed')
      epubImport.importEpub.mockRejectedValueOnce(error)

      await expect(epubModule.importBook('bad.epub')).rejects.toThrow('Import failed')
    })
  })

  describe('exportBook', () => {
    it('should call exportEpub with correct arguments', async () => {
      const book = {
        metadata: { title: 'Test Book' },
        contents: [],
        assets: []
      }
      const destination = 'output.epub'
      const options = { toc: { depth: 2 } }

      const result = await epubModule.exportBook(book, destination, options)

      expect(epubExport.exportEpub).toHaveBeenCalledWith(book, destination, options)
      expect(result).toBe('/path/to/exported.epub')
    })

    it('should work with default options', async () => {
      const book = {
        metadata: { title: 'Test Book' },
        contents: [],
        assets: []
      }
      const destination = 'output.epub'

      await epubModule.exportBook(book, destination)

      expect(epubExport.exportEpub).toHaveBeenCalledWith(book, destination, {})
    })

    it('should pass through any errors from exportEpub', async () => {
      const book = {
        metadata: { title: 'Test Book' },
        contents: [],
        assets: []
      }
      const error = new Error('Export failed')
      epubExport.exportEpub.mockRejectedValueOnce(error)

      await expect(epubModule.exportBook(book, 'bad.epub')).rejects.toThrow('Export failed')
    })
  })
})