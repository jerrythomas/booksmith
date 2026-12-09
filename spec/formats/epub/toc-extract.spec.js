import { describe, it, expect } from 'vitest'
import { readPackage } from '../../../src/formats/epub/package.js'
import { parseOpf } from '../../../src/formats/epub/manifest.js'
import { extractTocFromEpub } from '../../../src/formats/epub/navigation.js'
import { buildEpub, page, SCENARIOS } from '../../helpers/epub.js'

const tocOf = (file) => {
	const pkg = readPackage(file)
	return extractTocFromEpub(pkg, parseOpf(pkg))
}

/** Titles and hrefs only, nested. */
const shape = (entries) =>
	entries.map(({ title, href, children }) =>
		children.length ? [title, href, shape(children)] : [title, href]
	)

describe('package document', () => {
	it('lists the manifest with archive paths, the spine and the navigation sources', () => {
		const pkg = readPackage(SCENARIOS.nestedToc())
		const opf = parseOpf(pkg)

		expect(opf.items.get('f2')).toEqual({
			id: 'f2',
			href: 'OEBPS/ch1.xhtml',
			type: 'application/xhtml+xml',
			properties: []
		})
		expect(opf.spine).toEqual(['OEBPS/part1.xhtml', 'OEBPS/ch1.xhtml', 'OEBPS/ch2.xhtml'])
		expect(opf.nav).toBe('OEBPS/nav.xhtml')
		expect(opf.ncx).toBeNull()
	})

	it('finds an EPUB 2 NCX through the spine', () => {
		const opf = parseOpf(readPackage(SCENARIOS.ncxOnly()))

		expect(opf.nav).toBeNull()
		expect(opf.ncx).toBe('OEBPS/toc.ncx')
	})
})

describe('table of contents', () => {
	it('comes from the EPUB 3 navigation document, nested', () => {
		expect(shape(tocOf(SCENARIOS.nestedToc()))).toEqual([
			[
				'Part I',
				'OEBPS/part1.xhtml',
				[
					['Chapter 1', 'OEBPS/ch1.xhtml'],
					['Chapter 2', 'OEBPS/ch2.xhtml']
				]
			]
		])
	})

	it('keeps fragments on entries that point into a file', () => {
		expect(shape(tocOf(SCENARIOS.fragmentToc()))).toEqual([
			[
				'Chapter 1',
				'OEBPS/ch1.xhtml',
				[
					['First section', 'OEBPS/ch1.xhtml#s1'],
					['Second section', 'OEBPS/ch1.xhtml#s2']
				]
			]
		])
	})

	it('falls back to the EPUB 2 NCX', () => {
		expect(shape(tocOf(SCENARIOS.ncxOnly()))).toEqual([
			['Introduction', 'OEBPS/intro.xhtml'],
			['Part', 'OEBPS/ch1.xhtml', [['Chapter 1', 'OEBPS/ch1.xhtml']]]
		])
	})

	it('falls back to the spine, titled by each page', () => {
		const file = buildEpub({
			files: {
				'a.xhtml': page('Ignored title', '<h1>First heading</h1>'),
				'b.xhtml': page('Second page', '<p>No heading.</p>'),
				'c-final-words.xhtml': page('', '<p>Nothing.</p>')
			},
			spine: ['a.xhtml', 'b.xhtml', 'c-final-words.xhtml']
		})

		expect(shape(tocOf(file))).toEqual([
			['First heading', 'OEBPS/a.xhtml'],
			['Second page', 'OEBPS/b.xhtml'],
			['C final words', 'OEBPS/c-final-words.xhtml']
		])
	})

	it('gives every entry the same shape, with levels', () => {
		const [part] = tocOf(SCENARIOS.nestedToc())

		expect(part).toEqual(expect.objectContaining({ title: 'Part I', level: 1 }))
		expect(part.children[0]).toEqual({
			title: 'Chapter 1',
			href: 'OEBPS/ch1.xhtml',
			level: 2,
			children: []
		})
	})

	it('reads the minimal.epub fixture', () => {
		expect(tocOf('spec/fixtures/extract/minimal.epub').map((entry) => entry.title)).toEqual([
			'Preface',
			'Introduction',
			'Chapter 1',
			'Chapter 2',
			'Chapter 3',
			'Conclusion'
		])
	})

	it('refuses navigation entries that escape the archive', () => {
		const file = buildEpub({
			files: { 'a.xhtml': page('A', '<p>a</p>') },
			spine: ['a.xhtml'],
			toc: [['Escape', '../../../outside.xhtml']]
		})

		expect(() => tocOf(file)).toThrow('Unsafe href in EPUB: ../../../outside.xhtml')
	})
})
