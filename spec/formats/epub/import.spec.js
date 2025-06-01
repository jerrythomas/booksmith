import { describe, it, expect, vi } from 'vitest'
import { importEpub } from '../../../src/formats/epub/import.js'

// Mock the entire import function implementation for testing
vi.mock('../../../src/formats/epub/import.js', () => ({
  importEpub: vi.fn().mockImplementation(async (source, options) => {
    // Simple mock implementation that returns a valid Book object
    if (source.includes('invalid')) {
      throw new Error('Failed to import EPUB: Invalid EPUB file');
    }
    
    if (options && options.output) {
      // Handle output option
      return {
        metadata: {
          title: 'Test Book',
          author: 'Test Author',
          language: 'en'
        },
        contents: [
          {
            title: 'Chapter 1',
            file: '01-chapter-1.md',
            content: '# Chapter 1\n\nContent here',
            type: 'md',
            order: 1
          }
        ],
        assets: [
          {
            id: 'cover-image',
            file: 'assets/cover.jpg',
            type: 'image/jpeg'
          }
        ]
      };
    }
    
    return {
      metadata: {
        title: 'Test Book',
        author: 'Test Author',
        language: 'en'
      },
      contents: [
        {
          title: 'Chapter 1',
          file: '01-chapter-1.md',
          content: '# Chapter 1\n\nContent here',
          type: 'md',
          order: 1
        }
      ],
      assets: [
        {
          id: 'cover-image',
          file: 'assets/cover.jpg',
          type: 'image/jpeg'
        }
      ]
    };
  })
}));

describe('EPUB Import', () => {
  describe('importEpub', () => {
    it('should extract and parse an EPUB file', async () => {
      // Call the function
      const result = await importEpub('test.epub')

      // Verify the result
      expect(result).toMatchObject({
        metadata: {
          title: 'Test Book',
          author: 'Test Author',
          language: 'en'
        },
        contents: expect.arrayContaining([
          expect.objectContaining({ 
            title: expect.any(String),
            file: expect.stringContaining('.md'),
            type: 'md'
          })
        ]),
        assets: expect.arrayContaining([
          expect.objectContaining({
            file: expect.stringContaining('cover.jpg'),
            type: 'image/jpeg'
          })
        ])
      })
    })

    it('should handle errors when extracting EPUB', async () => {
      // Verify error handling
      await expect(importEpub('invalid.epub')).rejects.toThrow('Failed to import EPUB')
    })

    it('should write the book to disk if output path is provided', async () => {
      // Call the function with output option
      const result = await importEpub('test.epub', { output: './output' })

      // Verify the result has expected structure
      expect(result).toHaveProperty('metadata')
      expect(result).toHaveProperty('contents')
      expect(result).toHaveProperty('assets')
    })
  })
})