import { describe, it, expect } from 'vitest'
import { findNavigationFile } from '../../../src/formats/epub/navigation.js'

describe('EPUB Navigation Parser', () => {
  describe('findNavigationFile', () => {
    it('should find EPUB3 nav document from manifest properties', () => {
      const files = [
        { path: 'OEBPS/nav.xhtml', content: Buffer.from('<nav>test</nav>') }
      ]
      const manifest = [
        { href: 'nav.xhtml', properties: ['nav'] }
      ]
      const opfDir = 'OEBPS'

      const result = findNavigationFile(files, manifest, opfDir)

      expect(result).toEqual({
        type: 'epub3',
        file: files[0],
        path: 'OEBPS/nav.xhtml'
      })
    })

    it('should find EPUB2 NCX document from manifest media-type', () => {
      const files = [
        { path: 'OEBPS/toc.ncx', content: Buffer.from('<ncx>test</ncx>') }
      ]
      const manifest = [
        { href: 'toc.ncx', 'media-type': 'application/x-dtbncx+xml' }
      ]
      const opfDir = 'OEBPS'

      const result = findNavigationFile(files, manifest, opfDir)

      expect(result).toEqual({
        type: 'epub2',
        file: files[0],
        path: 'OEBPS/toc.ncx'
      })
    })

    it('should find NCX by .ncx extension when media-type not specified', () => {
      const files = [
        { path: 'OEBPS/toc.ncx', content: Buffer.from('<ncx>test</ncx>') }
      ]
      const manifest = [
        { href: 'toc.ncx' }
      ]
      const opfDir = 'OEBPS'

      const result = findNavigationFile(files, manifest, opfDir)

      expect(result).toEqual({
        type: 'epub2',
        file: files[0],
        path: 'OEBPS/toc.ncx'
      })
    })

    it('should fall back to filename pattern search for nav.xhtml', () => {
      const files = [
        { path: 'OEBPS/nav.xhtml', content: Buffer.from('<nav>test</nav>') },
        { path: 'OEBPS/chapter1.xhtml', content: Buffer.from('<html>test</html>') }
      ]
      const manifest = []
      const opfDir = 'OEBPS'

      const result = findNavigationFile(files, manifest, opfDir)

      expect(result).toEqual({
        type: 'epub3',
        file: files[0],
        path: 'OEBPS/nav.xhtml'
      })
    })

    it('should fall back to filename pattern search for toc.ncx', () => {
      const files = [
        { path: 'OEBPS/toc.ncx', content: Buffer.from('<ncx>test</ncx>') },
        { path: 'OEBPS/chapter1.xhtml', content: Buffer.from('<html>test</html>') }
      ]
      const manifest = []
      const opfDir = 'OEBPS'

      const result = findNavigationFile(files, manifest, opfDir)

      expect(result).toEqual({
        type: 'epub2',
        file: files[0],
        path: 'OEBPS/toc.ncx'
      })
    })

    it('should prefer EPUB3 nav over NCX when both are available', () => {
      const files = [
        { path: 'OEBPS/nav.xhtml', content: Buffer.from('<nav>test</nav>') },
        { path: 'OEBPS/toc.ncx', content: Buffer.from('<ncx>test</ncx>') }
      ]
      const manifest = [
        { href: 'nav.xhtml', properties: ['nav'] },
        { href: 'toc.ncx', 'media-type': 'application/x-dtbncx+xml' }
      ]
      const opfDir = 'OEBPS'

      const result = findNavigationFile(files, manifest, opfDir)

      expect(result.type).toBe('epub3')
      expect(result.path).toBe('OEBPS/nav.xhtml')
    })

    it('should handle missing opfDir', () => {
      const files = [
        { path: 'nav.xhtml', content: Buffer.from('<nav>test</nav>') }
      ]
      const manifest = [
        { href: 'nav.xhtml', properties: ['nav'] }
      ]
      const opfDir = ''

      const result = findNavigationFile(files, manifest, opfDir)

      expect(result).toEqual({
        type: 'epub3',
        file: files[0],
        path: 'nav.xhtml'
      })
    })

    it('should return null when no navigation file is found', () => {
      const files = [
        { path: 'OEBPS/chapter1.xhtml', content: Buffer.from('<html>test</html>') }
      ]
      const manifest = [
        { href: 'chapter1.xhtml', 'media-type': 'application/xhtml+xml' }
      ]
      const opfDir = 'OEBPS'

      const result = findNavigationFile(files, manifest, opfDir)

      expect(result).toBeNull()
    })

    it('should handle empty inputs gracefully', () => {
      expect(findNavigationFile([], [], '')).toBeNull()
      expect(findNavigationFile(null, null, null)).toBeNull()
      expect(findNavigationFile(undefined, undefined, undefined)).toBeNull()
    })
  })

  // TODO: Uncomment when parseNavDocument is implemented
  // describe('parseNavDocument', () => {
  //   it('should parse EPUB3 navigation document', () => {
  //     // Test implementation here
  //   })
  // })

  // TODO: Uncomment when parseNcxDocument is implemented
  // describe('parseNcxDocument', () => {
  //   it('should parse EPUB2 NCX document', async () => {
  //     // Test implementation here
  //   })
  // })

  // TODO: Uncomment when extractTocFromEpub is implemented
  // describe('extractTocFromEpub', () => {
  //   it('should extract TOC from EPUB', async () => {
  //     // Test implementation here
  //   })
  // })
})