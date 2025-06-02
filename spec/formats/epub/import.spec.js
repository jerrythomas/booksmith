import { describe, it, expect, vi, beforeEach } from 'vitest'
import { importEpub } from '../../../src/formats/epub/import.js'
import AdmZip from 'adm-zip'

// Mock dependencies
vi.mock('adm-zip')
vi.mock('../../../src/utils/file.js')
vi.mock('../../../src/formats/epub/opf.js')
vi.mock('path')
vi.mock('jsdom')

// Import mocked dependencies
import path from 'path'
import { JSDOM } from 'jsdom'
import { convertOpfToMetadata } from '../../../src/formats/epub/opf.js'
import { writeFile, makeDir } from '../../../src/utils/file.js'

describe('EPUB Import', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    
    // Mock path functions
    path.dirname.mockImplementation(p => p.split('/').slice(0, -1).join('/') || '.')
    path.basename.mockReturnValue('file.html')
    path.join.mockImplementation((...args) => args.join('/'))
    path.extname.mockReturnValue('.html')
    
    // Basic mocks
    makeDir.mockResolvedValue()
    writeFile.mockResolvedValue()
    
    // Mock JSDOM
    JSDOM.mockImplementation(() => ({
      window: {
        document: {
          body: { textContent: 'Converted markdown content' },
          querySelector: () => ({ textContent: 'Chapter Title' })
        }
      }
    }))
  })

  describe('importEpub', () => {
    it('should extract and parse an EPUB file', async () => {
      // Mock AdmZip implementation
      const mockEntries = [
        {
          entryName: 'META-INF/container.xml',
          isDirectory: false,
          getData: vi.fn().mockReturnValue(Buffer.from(
            '<?xml version="1.0"?>' +
            '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">' +
            '<rootfiles><rootfile full-path="content.opf" media-type="application/oebps-package+xml"/></rootfiles>' +
            '</container>'
          ))
        },
        {
          entryName: 'content.opf',
          isDirectory: false,
          getData: vi.fn().mockReturnValue(Buffer.from('<package></package>'))
        }
      ]
      
      AdmZip.mockImplementation(() => ({
        getEntries: vi.fn().mockReturnValue(mockEntries)
      }))
      
      // Mock convertOpfToMetadata
      convertOpfToMetadata.mockResolvedValue({
        metadata: {
          title: 'Test Book',
          creator: 'Test Author',
          language: 'en'
        },
        content: [],
        assets: []
      })
      
      const result = await importEpub('test.epub')
      
      // Verify basic expectations
      expect(AdmZip).toHaveBeenCalledWith('test.epub')
      expect(convertOpfToMetadata).toHaveBeenCalled()
      expect(result).toHaveProperty('metadata')
      expect(result.metadata.title).toBe('Test Book')
    })
    
    it('should handle errors when extracting EPUB', async () => {
      AdmZip.mockImplementation(() => {
        throw new Error('Invalid EPUB format')
      })
      
      await expect(importEpub('invalid.epub')).rejects.toThrow('Failed to extract EPUB')
    })
  })
})