import { describe, it, expect } from 'vitest'
import {
	findNavigationFile,
	parseNavDocument,
	parseNcxDocument
} from '../../../src/formats/epub/navigation.js'
import fs from 'fs'
import path from 'path'

describe('EPUB Navigation Parser', () => {
	const fixturesDir = path.join(process.cwd(), 'spec/fixtures/epub-navigation')

	describe('findNavigationFile', () => {
		it('should find EPUB3 nav document from manifest properties', () => {
			const files = [{ path: 'OEBPS/nav.xhtml', content: Buffer.from('<nav>test</nav>') }]
			const manifest = [{ href: 'nav.xhtml', properties: ['nav'] }]
			const opfDir = 'OEBPS'

			const result = findNavigationFile(files, manifest, opfDir)

			expect(result).toEqual({
				type: 'epub3',
				file: files[0],
				path: 'OEBPS/nav.xhtml'
			})
		})

		it('should find EPUB2 NCX document from manifest media-type', () => {
			const files = [{ path: 'OEBPS/toc.ncx', content: Buffer.from('<ncx>test</ncx>') }]
			const manifest = [{ href: 'toc.ncx', 'media-type': 'application/x-dtbncx+xml' }]
			const opfDir = 'OEBPS'

			const result = findNavigationFile(files, manifest, opfDir)

			expect(result).toEqual({
				type: 'epub2',
				file: files[0],
				path: 'OEBPS/toc.ncx'
			})
		})

		it('should find NCX by .ncx extension when media-type not specified', () => {
			const files = [{ path: 'OEBPS/toc.ncx', content: Buffer.from('<ncx>test</ncx>') }]
			const manifest = [{ href: 'toc.ncx' }]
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
			const files = [{ path: 'nav.xhtml', content: Buffer.from('<nav>test</nav>') }]
			const manifest = [{ href: 'nav.xhtml', properties: ['nav'] }]
			const opfDir = ''

			const result = findNavigationFile(files, manifest, opfDir)

			expect(result).toEqual({
				type: 'epub3',
				file: files[0],
				path: 'nav.xhtml'
			})
		})

		it('should return null when no navigation file is found', () => {
			const files = [{ path: 'OEBPS/chapter1.xhtml', content: Buffer.from('<html>test</html>') }]
			const manifest = [{ href: 'chapter1.xhtml', 'media-type': 'application/xhtml+xml' }]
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

	describe('parseNavDocument', () => {
		it('should parse a minimal EPUB3 navigation document', () => {
			const navContent = fs.readFileSync(path.join(fixturesDir, 'minimal-nav.xhtml'), 'utf8')
			const result = parseNavDocument(navContent)

			expect(Array.isArray(result)).toBe(true)
			expect(result).toHaveLength(2)
			expect(result[0]).toMatchObject({
				title: 'Introduction',
				href: 'intro.xhtml',
				level: 1,
				children: []
			})
			expect(result[1]).toMatchObject({
				title: 'Conclusion',
				href: 'conclusion.xhtml',
				level: 1,
				children: []
			})
		})

		it('should parse simple navigation document with nested structure', () => {
			const navContent = fs.readFileSync(path.join(fixturesDir, 'simple-nav.xhtml'), 'utf8')
			const result = parseNavDocument(navContent)

			expect(result).toHaveLength(5)

			// Test main chapters
			expect(result[0]).toMatchObject({
				title: 'Cover',
				href: 'cover.xhtml',
				level: 1,
				children: []
			})

			expect(result[2]).toMatchObject({
				title: 'Chapter 1: Introduction',
				href: 'chapter1.xhtml',
				level: 1
			})

			// Test nested sections
			expect(result[2].children).toHaveLength(2)
			expect(result[2].children[0]).toMatchObject({
				title: 'Section 1.1',
				href: 'chapter1.xhtml#section1',
				level: 2,
				children: []
			})
			expect(result[2].children[1]).toMatchObject({
				title: 'Section 1.2',
				href: 'chapter1.xhtml#section2',
				level: 2,
				children: []
			})
		})

		it('should parse complex nested navigation structure', () => {
			const navContent = fs.readFileSync(path.join(fixturesDir, 'nested-nav.xhtml'), 'utf8')
			const result = parseNavDocument(navContent)

			expect(result).toHaveLength(7)

			// Test Part I structure
			const partOne = result[2]
			expect(partOne).toMatchObject({
				title: 'Part I: Foundations',
				href: 'part1.xhtml',
				level: 1
			})
			expect(partOne.children).toHaveLength(2)

			// Test Chapter 1 nested structure
			const chapter1 = partOne.children[0]
			expect(chapter1).toMatchObject({
				title: 'Chapter 1: Introduction',
				href: 'chapter01.xhtml',
				level: 2
			})
			expect(chapter1.children).toHaveLength(3)

			// Test deeply nested motivation section
			const motivation = chapter1.children[1]
			expect(motivation).toMatchObject({
				title: '1.2 Motivation',
				href: 'chapter01.xhtml#motivation',
				level: 3
			})
			expect(motivation.children).toHaveLength(2)
			expect(motivation.children[0]).toMatchObject({
				title: '1.2.1 Problem Statement',
				href: 'chapter01.xhtml#problem',
				level: 4
			})
		})

		it('should handle ul lists in navigation', () => {
			const navContent = fs.readFileSync(path.join(fixturesDir, 'ul-nav.xhtml'), 'utf8')
			const result = parseNavDocument(navContent)

			expect(result).toHaveLength(4)

			const part1 = result[1]
			expect(part1).toMatchObject({
				title: 'Part 1: Basics',
				href: 'part1.xhtml',
				level: 1
			})
			expect(part1.children).toHaveLength(2)

			const part2 = result[2]
			expect(part2.children[0].children).toHaveLength(2)
			expect(part2.children[0].children[0]).toMatchObject({
				title: 'Advanced Patterns',
				href: 'chapter3.xhtml#section1',
				level: 3
			})
		})

		it('should return empty array when no nav element found', () => {
			const result = parseNavDocument('<html><body></body></html>')
			expect(result).toEqual([])
		})

		it('should return empty array when no list found in nav', () => {
			const result = parseNavDocument(
				'<html><body><nav epub:type="toc"><h1>Title</h1></nav></body></html>'
			)
			expect(result).toEqual([])
		})

		it('should handle parsing errors gracefully', () => {
			const result = parseNavDocument('invalid xml <unclosed')
			expect(result).toEqual([])
		})

		it('should handle malformed navigation document', () => {
			const navContent = fs.readFileSync(path.join(fixturesDir, 'invalid-nav.xhtml'), 'utf8')
			const result = parseNavDocument(navContent)
			// Should return empty array due to malformed XML
			expect(result).toEqual([])
		})
	})

	describe('parseNcxDocument', () => {
		const simpleNcx = fs.readFileSync(path.join(fixturesDir, 'simple-toc.ncx'), 'utf8')
		const nestedNcx = fs.readFileSync(path.join(fixturesDir, 'nested-toc.ncx'), 'utf8')

		it('should parse top-level navPoints in playOrder with their hrefs', () => {
			const result = parseNcxDocument(simpleNcx)

			expect(result.map(({ title, href, level }) => ({ title, href, level }))).toEqual([
				{ title: 'Cover', href: 'cover.xhtml', level: 1 },
				{ title: 'Preface', href: 'preface.xhtml', level: 1 },
				{ title: 'Chapter 1: Introduction', href: 'chapter1.xhtml', level: 1 },
				{ title: 'Chapter 2: Getting Started', href: 'chapter2.xhtml', level: 1 },
				{ title: 'Appendix', href: 'appendix.xhtml', level: 1 }
			])
		})

		it('should keep fragment hrefs on nested navPoints', () => {
			const [, , chapter1] = parseNcxDocument(simpleNcx)

			expect(chapter1.children).toEqual([
				{ title: 'Section 1.1', href: 'chapter1.xhtml#section1', level: 2, children: [] },
				{ title: 'Section 1.2', href: 'chapter1.xhtml#section2', level: 2, children: [] }
			])
		})

		it('should parse three levels of nesting', () => {
			const [part] = parseNcxDocument(nestedNcx)

			expect(part).toEqual({
				title: 'Part I',
				href: 'text/part1.xhtml',
				level: 1,
				children: [
					{
						title: 'Chapter 1',
						href: 'text/ch1.xhtml',
						level: 2,
						children: [{ title: 'Section 1.1', href: 'text/ch1.xhtml#s1', level: 3, children: [] }]
					},
					{ title: 'Chapter 2', href: 'text/ch2.xhtml', level: 2, children: [] }
				]
			})
		})

		it('should fall back to "Section <id>" when a navPoint has no label', () => {
			const result = parseNcxDocument(nestedNcx)

			expect(result[1]).toEqual({
				title: 'Section untitled',
				href: 'text/notes.xhtml',
				level: 1,
				children: []
			})
		})

		it('should return an empty array when there is no navMap', () => {
			const ncx =
				'<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/"><docTitle><text>x</text></docTitle></ncx>'
			expect(parseNcxDocument(ncx)).toEqual([])
		})

		it('should return an empty array for malformed XML', () => {
			expect(parseNcxDocument('<ncx><navMap><navPoint>')).toEqual([])
		})
	})
})
