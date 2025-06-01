import { describe, it, expect, vi, beforeEach } from 'vitest'
import { exportEpub } from '../../../src/formats/epub/export.js'
import * as toc from '../../../src/formats/epub/toc.js'
import * as opf from '../../../src/formats/epub/opf.js'
import JSZip from 'jszip'
import fs from 'fs'
import path from 'path'

// Mock dependencies
vi.mock('jszip')
vi.mock('fs')
vi.mock('path')
vi.mock('../../../src/formats/epub/toc.js')
vi.mock('../../../src/formats/epub/opf.js')
vi.mock('@lukeed/uuid/secure', () => ({
  v4: () => '12345678-1234-1234-1234-123456789012'
}))

describe('EPUB Export', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    
    // Mock path.join to simply join strings with /
    path.join.mockImplementation((...parts) => parts.join('/'))
    
    // Mock generateTOC
    toc.generateTOC.mockReturnValue('<html>Table of Contents</html>')
    
    // Mock getOPF
    opf.getOPF.mockReturnValue('<package>OPF Content</package>')
    
    // Mock fs.mkdirSync
    fs.mkdirSync.mockReturnValue(undefined)
    
    // Mock fs.writeFileSync
    fs.writeFileSync.mockReturnValue(undefined)
    
    // Mock fs.readFileSync
    fs.readFileSync.mockReturnValue(Buffer.from('file content'))
    
    // Mock JSZip
    const mockZip = {
      file: vi.fn(),
      generateAsync: vi.fn().mockResolvedValue(Buffer.from('epub content'))
    }
    JSZip.mockReturnValue(mockZip)
  })

  describe('exportEpub', () => {
    it('should generate and write an EPUB file', async () => {
      // Create a test book
      const book = {
        metadata: {
          title: 'Test Book',
          author: 'Test Author',
          language: 'en'
        },
        contents: [
          { title: 'Chapter 1', file: 'chapter1.md', content: '# Chapter 1', order: 1 },
          { title: 'Chapter 2', file: 'chapter2.md', content: '# Chapter 2', order: 2 }
        ],
        assets: [
          { id: 'cover-image', file: 'cover.jpg', type: 'image/jpeg' }
        ]
      }

      // Call the function
      const result = await exportEpub(book, 'output-dir')

      // Verify TOC was generated
      expect(toc.generateTOC).toHaveBeenCalledWith(book.contents, expect.any(Object))

      // Verify OPF was generated
      expect(opf.getOPF).toHaveBeenCalledWith(expect.objectContaining({
        metadata: book.metadata,
        assets: book.assets
      }))

      // Verify directory was created
      expect(fs.mkdirSync).toHaveBeenCalledWith('output-dir', { recursive: true })

      // Verify zip file operations
      const mockZip = JSZip()
      expect(mockZip.file).toHaveBeenCalledWith('content.opf', expect.any(String))
      expect(mockZip.file).toHaveBeenCalledWith('toc.xhtml', expect.any(String))
      
      // Verify content files were added
      expect(mockZip.file).toHaveBeenCalledWith('chapter1.md', expect.anything())
      expect(mockZip.file).toHaveBeenCalledWith('chapter2.md', expect.anything())
      
      // Verify assets were added
      expect(mockZip.file).toHaveBeenCalledWith('cover.jpg', expect.anything())
      
      // Verify EPUB was written
      expect(fs.writeFileSync).toHaveBeenCalledWith(
        'output-dir/Test Book.epub',
        expect.anything()
      )
      
      // Verify result is the path to the EPUB file
      expect(result).toBe('output-dir/Test Book.epub')
    })

    it('should handle books with no assets', async () => {
      // Create a test book with no assets
      const book = {
        metadata: {
          title: 'No Assets Book'
        },
        contents: [
          { title: 'Chapter 1', file: 'chapter1.md', content: '# Chapter 1', order: 1 }
        ]
      }

      // Call the function
      await exportEpub(book, 'output-dir')

      // Verify id was added
      expect(opf.getOPF).toHaveBeenCalledWith(expect.objectContaining({
        id: expect.any(String),
        metadata: expect.objectContaining({
          language: 'en' // Default language
        }),
        assets: [] // Empty assets array
      }))
    })

    it('should use custom options', async () => {
      // Create a test book
      const book = {
        metadata: {
          title: 'Options Test'
        },
        contents: [],
        assets: []
      }

      const options = {
        toc: { hierarchical: true },
        source: '/custom/source'
      }

      // Call the function with options
      await exportEpub(book, 'output-dir', options)

      // Verify toc options were passed
      expect(toc.generateTOC).toHaveBeenCalledWith([], options.toc)
      
      // Verify JSZip generation with custom source
      const mockZip = JSZip()
      expect(mockZip.generateAsync).toHaveBeenCalled()
    })

    it('should handle missing metadata', async () => {
      // Create a test book with minimal data
      const book = {
        contents: [
          { title: 'Content', file: 'content.md', content: 'Test content' }
        ]
      }

      // Call the function
      const result = await exportEpub(book, 'output-dir')

      // Verify metadata was initialized
      expect(opf.getOPF).toHaveBeenCalledWith(expect.objectContaining({
        metadata: expect.objectContaining({
          language: 'en'
        })
      }))

      // Verify result uses default name
      expect(result).toBe('output-dir/book.epub')
    })

    it('should add file extension to output if missing', async () => {
      // Create a minimal test book
      const book = {
        metadata: { title: 'Extension Test' },
        contents: [],
        assets: []
      }

      // Call the function with a destination without extension
      await exportEpub(book, 'output-dir')

      // Verify EPUB was written with proper extension
      expect(fs.writeFileSync).toHaveBeenCalledWith(
        'output-dir/Extension Test.epub',
        expect.anything()
      )
    })
  })
})