import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import * as io from '../../src/core/io.js'
import * as fileUtils from '../../src/utils/file.js'
import * as bookCore from '../../src/core/book.js'
import { CONFIG_FILE } from '../../src/constants.js'
import path from 'path'

// Mock dependencies
vi.mock('../../src/utils/file.js')
vi.mock('../../src/core/book.js')
vi.mock('../../src/constants.js', () => ({
  CONFIG_FILE: 'book.json'
}))

describe('Core IO Module', () => {
  const mockBookDirectory = '/test/book'
  const mockBook = {
    metadata: {
      title: 'Test Book',
      author: 'Test Author'
    },
    contents: [
      { 
        file: 'chapter1.md', 
        title: 'Chapter 1', 
        content: '# Chapter 1\n\nContent here'
      }
    ],
    assets: [
      {
        id: 'test-image',
        file: 'assets/image.png',
        type: 'image/png',
        content: Buffer.from('mock image data')
      }
    ],
    id: 'test-uuid-123'
  }

  beforeEach(() => {
    vi.resetAllMocks()
  })

  describe('saveBook', () => {
    it('should save a book to disk', async () => {
      // Call the function
      await io.saveBook(mockBook, mockBookDirectory)

      // Verify directory was created
      expect(fileUtils.makeDir).toHaveBeenCalledWith(mockBookDirectory)

      // Verify metadata was written
      expect(fileUtils.writeFile).toHaveBeenCalledWith(
        path.join(mockBookDirectory, CONFIG_FILE),
        expect.stringContaining('"metadata"')
      )

      // Verify content files were written
      expect(fileUtils.writeFile).toHaveBeenCalledWith(
        path.join(mockBookDirectory, 'chapter1.md'),
        expect.stringContaining('# Chapter 1')
      )

      // Verify asset files were written
      expect(fileUtils.writeFile).toHaveBeenCalledWith(
        path.join(mockBookDirectory, 'assets/image.png'),
        expect.anything(),
        'binary'
      )
    })

    it('should handle frontmatter in content files', async () => {
      const bookWithMetadata = {
        ...mockBook,
        contents: [
          { 
            file: 'chapter1.md', 
            title: 'Chapter 1',
            order: 1,
            custom: 'value',
            content: '# Chapter 1\n\nContent here'
          }
        ]
      }

      await io.saveBook(bookWithMetadata, mockBookDirectory)

      // Verify content with frontmatter was written
      expect(fileUtils.writeFile).toHaveBeenCalledWith(
        path.join(mockBookDirectory, 'chapter1.md'),
        expect.stringContaining('---')
      )
      expect(fileUtils.writeFile).toHaveBeenCalledWith(
        path.join(mockBookDirectory, 'chapter1.md'),
        expect.stringContaining('"title": "Chapter 1"')
      )
      expect(fileUtils.writeFile).toHaveBeenCalledWith(
        path.join(mockBookDirectory, 'chapter1.md'),
        expect.stringContaining('"custom": "value"')
      )
    })

    it('should handle errors during saving', async () => {
      // Mock makeDir to throw an error
      fileUtils.makeDir.mockRejectedValue(new Error('Directory creation failed'))

      // Verify error is thrown
      await expect(io.saveBook(mockBook, mockBookDirectory))
        .rejects.toThrow('Failed to save book')
    })
  })

  describe('loadBook', () => {
    it('should load a book from disk', async () => {
      // Mock file existence check
      fileUtils.fileExists.mockResolvedValue(true)

      // Mock scanBookFolder to return a book
      bookCore.scanBookFolder.mockResolvedValue(mockBook)

      // Call the function
      const result = await io.loadBook(mockBookDirectory)

      // Verify results
      expect(result).toEqual(mockBook)
      expect(fileUtils.fileExists).toHaveBeenCalledWith(mockBookDirectory)
      expect(fileUtils.fileExists).toHaveBeenCalledWith(
        path.join(mockBookDirectory, CONFIG_FILE)
      )
      expect(bookCore.scanBookFolder).toHaveBeenCalledWith(mockBookDirectory)
    })

    it('should throw error if directory does not exist', async () => {
      // Mock directory not existing
      fileUtils.fileExists.mockResolvedValue(false)

      // Verify error is thrown
      await expect(io.loadBook(mockBookDirectory))
        .rejects.toThrow('Directory does not exist')
    })

    it('should throw error if directory is not a valid book', async () => {
      // Mock directory existing but no book.json
      fileUtils.fileExists.mockImplementation(async (path) => {
        return !path.includes(CONFIG_FILE)
      })

      // Verify error is thrown
      await expect(io.loadBook(mockBookDirectory))
        .rejects.toThrow('Not a valid book directory')
    })

    it('should handle errors during loading', async () => {
      // Mock fileExists to throw an error
      fileUtils.fileExists.mockRejectedValue(new Error('Permission denied'))

      // Verify error is thrown
      await expect(io.loadBook(mockBookDirectory))
        .rejects.toThrow('Failed to load book')
    })
  })

  describe('isBook', () => {
    it('should return true for a valid book directory', async () => {
      // Mock file existence check for book.json
      fileUtils.fileExists.mockResolvedValue(true)

      // Call the function
      const result = await io.isBook(mockBookDirectory)

      // Verify result
      expect(result).toBe(true)
      expect(fileUtils.fileExists).toHaveBeenCalledWith(
        path.join(mockBookDirectory, CONFIG_FILE)
      )
    })

    it('should return false for a directory without a book.json', async () => {
      // Mock file existence check for book.json
      fileUtils.fileExists.mockResolvedValue(false)

      // Call the function
      const result = await io.isBook(mockBookDirectory)

      // Verify result
      expect(result).toBe(false)
    })

    it('should return false when errors occur', async () => {
      // Mock fileExists to throw an error
      fileUtils.fileExists.mockRejectedValue(new Error('Permission denied'))

      // Call the function
      const result = await io.isBook(mockBookDirectory)

      // Should catch errors and return false
      expect(result).toBe(false)
    })
  })
})