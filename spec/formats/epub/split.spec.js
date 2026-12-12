import { describe, it, expect } from 'vitest'
import { readPackage } from '../../../src/formats/epub/package.js'
import { parseOpf } from '../../../src/formats/epub/manifest.js'
import { extractTocFromEpub } from '../../../src/formats/epub/navigation.js'
import { planOutput } from '../../../src/formats/epub/plan.js'
import { splitContent, parsePage } from '../../../src/formats/epub/split.js'
import { buildEpub, page, SCENARIOS } from '../../helpers/epub.js'

const normalise = (text) => text.replace(/\s+/g, ' ').trim()

/** The words of a node, with a space between text nodes (textContent glues blocks together). */
function words(node) {
	const parts = []
	const walk = (current) => {
		if (current.nodeType === 3) parts.push(current.data)
		current.childNodes.forEach(walk)
	}
	walk(node)
	return normalise(parts.join(' '))
}

/** Splits a book, returning each planned file with the text it received. */
function split(file) {
	const pkg = readPackage(file)
	const opf = parseOpf(pkg)
	const plan = planOutput(extractTocFromEpub(pkg, opf))
	const segments = splitContent({ pkg, opf, plan })
	return {
		pkg,
		opf,
		texts: plan.map((entry, i) => [entry.path, words(segments[i])])
	}
}

/** The text of every spine page, in order. */
const spineText = ({ pkg, opf }) =>
	normalise(
		opf.spine.map((href) => words(parsePage(pkg.files.get(href).toString()).body)).join(' ')
	)

describe('splitting content along the table of contents', () => {
	it('gives each file of a nested book to its entry', () => {
		expect(split(SCENARIOS.nestedToc()).texts).toEqual([
			['01-part-i/README.md', 'Part I Part one opens.'],
			['01-part-i/01-chapter-1.md', 'Chapter 1 First chapter.'],
			['01-part-i/02-chapter-2.md', 'Chapter 2 Second chapter.']
		])
	})

	it('cuts one file at fragment anchors, without duplicating or losing text', () => {
		expect(split(SCENARIOS.fragmentToc()).texts).toEqual([
			['01-chapter-1/README.md', 'Chapter 1 Opening words.'],
			['01-chapter-1/01-first-section.md', 'First section Alpha text.'],
			['01-chapter-1/02-second-section.md', 'Second section Beta text.']
		])
	})

	it('starts a section at the block holding an inline anchor', () => {
		const file = buildEpub({
			files: {
				'a.xhtml': page(
					'A',
					'<p>Intro text.</p><p>Lead in <a id="s1"/>the section.</p><p>After.</p>'
				)
			},
			spine: ['a.xhtml'],
			toc: [['Start', 'a.xhtml', [['Section', 'a.xhtml#s1']]]]
		})

		expect(split(file).texts).toEqual([
			['01-start/README.md', 'Intro text.'],
			['01-start/01-section.md', 'Lead in the section. After.']
		])
	})

	it('reads an anchor on the body itself as the page start (Calibre conversions)', () => {
		const withBodyId = (id, body) =>
			page('X', body).replace('<body>', `<body id="${id}" class="calibre">`)
		const file = buildEpub({
			files: {
				'part0001.html': withBodyId('UGI0-abc', '<h1>One</h1><p>First.</p>'),
				'part0002.html': withBodyId('1T140-abc', '<h1>Two</h1><p>Second.</p>')
			},
			spine: ['part0001.html', 'part0002.html'],
			toc: [
				['One', 'part0001.html#UGI0-abc'],
				['Two', 'part0002.html#1T140-abc']
			]
		})

		expect(split(file).texts).toEqual([
			['01-one.md', 'One First.'],
			['02-two.md', 'Two Second.']
		])
	})

	it('gives pages the TOC never mentions to the entry before them', () => {
		const file = buildEpub({
			files: {
				'cover.xhtml': page('Cover', '<p>Cover text.</p>'),
				'a.xhtml': page('A', '<h1>A</h1>'),
				'interlude.xhtml': page('Interlude', '<p>Between.</p>'),
				'b.xhtml': page('B', '<h1>B</h1>')
			},
			spine: ['cover.xhtml', 'a.xhtml', 'interlude.xhtml', 'b.xhtml'],
			toc: [
				['A', 'a.xhtml'],
				['B', 'b.xhtml']
			]
		})

		expect(split(file).texts).toEqual([
			['01-a.md', 'Cover text. A Between.'],
			['02-b.md', 'B']
		])
	})

	it('leaves a parent empty when it starts where its first child does', () => {
		expect(split(SCENARIOS.ncxOnly()).texts).toEqual([
			['01-introduction.md', 'Introduction Hello.'],
			['02-part/README.md', ''],
			['02-part/01-chapter-1.md', 'Chapter 1 Body.']
		])
	})

	it.each([...Object.keys(SCENARIOS), 'minimal.epub'])(
		'keeps every word of the %s spine',
		(name) => {
			const file =
				name === 'minimal.epub' ? 'spec/fixtures/extract/minimal.epub' : SCENARIOS[name]()
			const result = split(file)

			expect(normalise(result.texts.map(([, text]) => text).join(' '))).toBe(spineText(result))
		}
	)
})
