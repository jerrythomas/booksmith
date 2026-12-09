import { describe, it, expect } from 'vitest'
import { planOutput, fileSlug } from '../../../src/formats/epub/plan.js'

const entry = (title, href, children = []) => ({ title, href, level: 1, children })

describe('planning the imported layout', () => {
	it('turns a nested TOC into numbered folders, with the parent’s own text in README.md', () => {
		const plan = planOutput([
			entry('Part I', 'OEBPS/part1.xhtml', [
				entry('Chapter 1', 'OEBPS/ch1.xhtml'),
				entry('Chapter 2', 'OEBPS/ch2.xhtml')
			]),
			entry('Afterword', 'OEBPS/after.xhtml')
		])

		expect(plan.map(({ path, title, href, fragment }) => [path, title, href, fragment])).toEqual([
			['01-part-i/README.md', 'Part I', 'OEBPS/part1.xhtml', null],
			['01-part-i/01-chapter-1.md', 'Chapter 1', 'OEBPS/ch1.xhtml', null],
			['01-part-i/02-chapter-2.md', 'Chapter 2', 'OEBPS/ch2.xhtml', null],
			['02-afterword.md', 'Afterword', 'OEBPS/after.xhtml', null]
		])
	})

	it('splits a fragment href into the file and the anchor', () => {
		const [, first] = planOutput([
			entry('Chapter 1', 'OEBPS/ch1.xhtml', [entry('First section', 'OEBPS/ch1.xhtml#s1')])
		])

		expect(first).toEqual(
			expect.objectContaining({
				path: '01-chapter-1/01-first-section.md',
				href: 'OEBPS/ch1.xhtml',
				fragment: 's1'
			})
		)
	})

	it('pads numbers so files sort in reading order', () => {
		const plan = planOutput(
			Array.from({ length: 120 }, (_, i) => entry(`Chapter ${i + 1}`, `c${i}.xhtml`))
		)

		expect(plan[0].path).toBe('001-chapter-1.md')
		expect(plan[119].path).toBe('120-chapter-120.md')
	})

	it.each([
		['Part I', 'part-i'],
		['Chapter 2: The Road', 'chapter-2-the-road'],
		['Café & Crème', 'cafe-creme'],
		['  ...  ', 'section'],
		['../../etc/passwd', 'etc-passwd']
	])('names %j as %j', (title, slug) => {
		expect(fileSlug(title)).toBe(slug)
	})
})
