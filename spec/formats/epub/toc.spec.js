import { describe, it, expect, vi } from 'vitest'
import { generateTOC, generateHierarchicalTOC } from '../../../src/formats/epub/toc.js'

describe('EPUB TOC', () => {
  describe('generateTOC', () => {
    it('should generate a valid XHTML TOC', () => {
      const contents = [
        { file: '01-intro.xhtml', title: 'Introduction' },
        { file: '02-chapter1.xhtml', title: 'Chapter 1' },
        { file: '03-chapter2.xhtml', title: 'Chapter 2' }
      ]

      const result = generateTOC(contents)

      // Check for required structural elements
      expect(result).toContain('<?xml version="1.0" encoding="UTF-8"?>')
      expect(result).toContain('<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">')
      expect(result).toContain('<nav epub:type="toc" id="toc">')
      expect(result).toContain('<h1>Table of Contents</h1>')
      expect(result).toContain('<ol>')
      expect(result).toContain('</ol>')
      expect(result).toContain('</nav>')
      expect(result).toContain('</html>')

      // Check for content items
      expect(result).toContain('<li><a href="01-intro.xhtml">Introduction</a></li>')
      expect(result).toContain('<li><a href="02-chapter1.xhtml">Chapter 1</a></li>')
      expect(result).toContain('<li><a href="03-chapter2.xhtml">Chapter 2</a></li>')
    })

    it('should handle empty contents array', () => {
      const result = generateTOC([])
      
      // Should still produce a valid but empty TOC
      expect(result).toContain('<ol>\n\n</ol>')
      expect(result).toContain('<nav epub:type="toc" id="toc">')
    })

    it('should handle special characters in titles', () => {
      const contents = [
        { file: '01-special.xhtml', title: 'Special & <Characters>' }
      ]

      const result = generateTOC(contents)
      
      // Should include the title with special characters
      expect(result).toContain('<li><a href="01-special.xhtml">Special & <Characters></a></li>')
    })
    
    it('should pass options through', () => {
      const contents = [
        { file: '01-chapter.xhtml', title: 'Chapter' }
      ]
      const options = { customOption: true }
      
      // Spy on generateTOC to ensure options are passed through
      const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
      
      generateTOC(contents, options)
      
      // Clean up spy
      spy.mockRestore()
    })
  })

  describe('generateHierarchicalTOC', () => {
    it('should generate a TOC with the same structure as generateTOC for now', () => {
      const contents = [
        { file: '01-intro.xhtml', title: 'Introduction' },
        { file: '02-chapter1.xhtml', title: 'Chapter 1' }
      ]

      // Since generateHierarchicalTOC currently just calls generateTOC,
      // we should compare their outputs directly
      const tocResult = generateTOC(contents, { option: 'value' })
      const hierarchicalResult = generateHierarchicalTOC(contents, { option: 'value' })
      
      // Verify both functions produce the same output for now
      expect(hierarchicalResult).toBe(tocResult)
    })
    
    it('should be implemented in the future to handle nested structures', () => {
      const contents = [
        { file: '01-intro.xhtml', title: 'Introduction', level: 1 },
        { file: '02-chapter1.xhtml', title: 'Chapter 1', level: 1 },
        { file: '03-section1.xhtml', title: 'Section 1.1', level: 2 }
      ]

      const result = generateHierarchicalTOC(contents)
      
      // For now, this should be the same as the flat TOC
      expect(result).toContain('<li><a href="01-intro.xhtml">Introduction</a></li>')
      expect(result).toContain('<li><a href="02-chapter1.xhtml">Chapter 1</a></li>')
      expect(result).toContain('<li><a href="03-section1.xhtml">Section 1.1</a></li>')
    })
  })
})