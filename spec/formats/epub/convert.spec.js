import { describe, it, expect } from 'vitest'
import { readPackage } from '../../../src/formats/epub/package.js'
import { parseOpf } from '../../../src/formats/epub/manifest.js'
import { extractTocFromEpub } from '../../../src/formats/epub/navigation.js'
import { planOutput } from '../../../src/formats/epub/plan.js'
import { splitContent } from '../../../src/formats/epub/split.js'
import { convertBook, assetPath } from '../../../src/formats/epub/convert.js'
import { buildEpub, page, SCENARIOS } from '../../helpers/epub.js'

/** Runs the pipeline up to conversion. */
function convert(file) {
	const pkg = readPackage(file)
	const opf = parseOpf(pkg)
	const plan = planOutput(extractTocFromEpub(pkg, opf))
	return convertBook({ pkg, opf, plan, segments: splitContent({ pkg, opf, plan }) })
}

const pageText = (book, file) => book.contents.find((item) => item.file === file).content

const linkedBook = () =>
	buildEpub({
		files: {
			'ch1.xhtml': page(
				'One',
				'<h1>One</h1><p>See <a href="ch3.xhtml#results">the results</a>, <a href="ch3.xhtml#note">a note</a>, <a href="ch3.xhtml">chapter three</a>, <a href="#later">below</a>, <a href="https://example.com">the web</a> and <a href="missing.xhtml#x">nowhere</a>.</p><h2 id="later">Later</h2>'
			),
			'ch3.xhtml': page(
				'Three',
				'<h1>Three</h1><h2 id="results">Results</h2><p id="note">A noted paragraph.</p>'
			)
		},
		spine: ['ch1.xhtml', 'ch3.xhtml'],
		toc: [
			['One', 'ch1.xhtml'],
			['Part', 'ch3.xhtml', [['Three', 'ch3.xhtml']]]
		]
	})

describe('links in the imported book', () => {
	it('point at the imported files and the heading slugs the reader generates', () => {
		const book = convert(linkedBook())
		const one = pageText(book, '01-one.md')

		expect(one).toContain('[the results](02-part/01-three.md#results)')
		// an id that is not on a heading leads to the heading before it
		expect(one).toContain('[a note](02-part/01-three.md#results)')
		expect(one).toContain('[chapter three](02-part/01-three.md)')
		expect(one).toContain('[below](#later)')
		expect(one).toContain('[the web](https://example.com)')
	})

	it('reports links it cannot resolve, keeping them', () => {
		const book = convert(linkedBook())

		expect(pageText(book, '01-one.md')).toContain('[nowhere](missing.xhtml#x)')
		expect(book.warnings).toEqual(['01-one.md links to missing.xhtml#x, which is not in the book'])
	})
	it('resolve footnote links kept as HTML, and report those that go nowhere', () => {
		const book = convert(
			buildEpub({
				files: {
					'ch1.xhtml': page(
						'One',
						'<h1>One</h1><p>A claim.<sup><a href="notes.xhtml#n1">[1]</a></sup> Lost.<sup><a href="gone.xhtml#n9">[9]</a></sup></p>'
					),
					'notes.xhtml': page('Notes', '<h1>Notes</h1><p id="n1">The source.</p>')
				},
				spine: ['ch1.xhtml', 'notes.xhtml'],
				toc: [
					['One', 'ch1.xhtml'],
					['Notes', 'notes.xhtml']
				]
			})
		)
		const one = pageText(book, '01-one.md')

		expect(one).toContain('<sup><a href="02-notes.md#notes">[1]</a></sup>')
		expect(one).toContain('<sup><a href="gone.xhtml#n9">[9]</a></sup>')
		expect(book.warnings).toEqual(['01-one.md links to gone.xhtml#n9, which is not in the book'])
	})

	it('send a link to a page body id (as Calibre writes) to where that page starts', () => {
		const withBodyId = (id, body) =>
			page('X', body).replace('<body>', `<body id="${id}" class="calibre">`)
		const book = convert(
			buildEpub({
				files: {
					'part0001.html': withBodyId(
						'UGI0-abc',
						'<h1>Contents</h1><p><a href="part0002.html#1T140-abc">Chapter Two</a></p>'
					),
					'part0002.html': withBodyId('1T140-abc', '<h1>Two</h1><p>Second.</p>')
				},
				spine: ['part0001.html', 'part0002.html'],
				toc: [
					['Contents', 'part0001.html#UGI0-abc'],
					['Two', 'part0002.html#1T140-abc']
				]
			})
		)

		expect(pageText(book, '01-contents.md')).toContain('[Chapter Two](02-two.md)')
		expect(book.warnings).toEqual([])
	})
})

describe('assets in the imported book', () => {
	it('keeps their folders, so files with the same name stay apart', () => {
		const book = convert(SCENARIOS.duplicateAssets())

		expect(book.assets.map((asset) => asset.file).sort()).toEqual([
			'assets/images/a/fig.png',
			'assets/images/b/fig.png'
		])
		expect(book.assets.find((a) => a.file === 'assets/images/b/fig.png').content.length).toBe(
			book.assets.find((a) => a.file === 'assets/images/a/fig.png').content.length + 1
		)
		const chapter = pageText(book, '01-chapter-1.md')
		expect(chapter).toContain('![First](assets/images/a/fig.png)')
		expect(chapter).toContain('![Second](assets/images/b/fig.png)')
	})

	it('points images from pages in folders back up to the assets', () => {
		const file = buildEpub({
			files: {
				'part.xhtml': page('Part', '<h1>Part</h1>'),
				'ch.xhtml': page('Chapter', '<h1>Chapter</h1><p><img src="img/map.png" alt="Map"/></p>'),
				'img/map.png': Buffer.from([1, 2, 3])
			},
			spine: ['part.xhtml', 'ch.xhtml'],
			toc: [['Part', 'part.xhtml', [['Chapter', 'ch.xhtml']]]]
		})

		expect(pageText(convert(file), '01-part/01-chapter.md')).toContain(
			'![Map](../assets/img/map.png)'
		)
	})

	it('resolves links in pages the TOC never mentions against their own page', () => {
		const file = buildEpub({
			files: {
				'text/a.xhtml': page('A', '<h1>A</h1>'),
				'other/interlude.xhtml': page('Interlude', '<p><img src="../img/x.png" alt="X"/></p>'),
				'img/x.png': Buffer.from([1])
			},
			spine: ['text/a.xhtml', 'other/interlude.xhtml'],
			toc: [['A', 'text/a.xhtml']]
		})

		expect(pageText(convert(file), '01-a.md')).toContain('![X](assets/img/x.png)')
	})

	it('keeps every asset under assets/, never outside the book folder', () => {
		expect(assetPath('OEBPS/images/a.png', 'OEBPS')).toBe('assets/images/a.png')
		expect(assetPath('OEBPS/cover.jpeg', 'OEBPS')).toBe('assets/cover.jpeg')
		expect(assetPath('images/a.png', '')).toBe('assets/images/a.png')
		expect(assetPath('shared/fonts/x.ttf', 'OEBPS/content')).toBe('assets/shared/fonts/x.ttf')
	})
})

describe('pages of the imported book', () => {
	it('carry their title and source in front matter, with Markdown bodies', () => {
		const [first] = convert(SCENARIOS.nestedToc()).contents

		expect(first).toEqual(
			expect.objectContaining({
				file: '01-part-i/README.md',
				title: 'Part I',
				frontMatter: { title: 'Part I', source: 'OEBPS/part1.xhtml' }
			})
		)
		expect(first.content).toBe('# Part I\n\nPart one opens.\n')
	})

	it('skips the empty README of a parent that starts where its first child does', () => {
		expect(convert(SCENARIOS.ncxOnly()).contents.map((item) => item.file)).toEqual([
			'01-introduction.md',
			'02-part/01-chapter-1.md'
		])
	})
})
