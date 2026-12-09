import { describe, it, expect } from 'vitest'
import { createSelector, resolveAnchor } from '../../src/review/anchor.js'

const PAGE = [
	{ heading: null, text: 'Payments move through the gateway.\n' },
	{
		heading: 'queues',
		text: '\nToday retries are unbounded, which can flood the dead-letter queue. Retries are logged.\n'
	},
	{ heading: 'settlement', text: '\nSettlement runs nightly. Retries are not used here.\n' }
]

const select = (sections, heading, exact, nth = 0) => {
	const section = sections.find((s) => s.heading === heading)
	let start = -1
	for (let i = 0; i <= nth; i++) start = section.text.indexOf(exact, start + 1)
	return createSelector(section, start, start + exact.length)
}

const quoted = (sections, found) =>
	sections.find((s) => s.heading === found.heading).text.slice(found.start, found.end)

describe('anchors', () => {
	it('records the quote with its surrounding text and position', () => {
		const target = select(PAGE, 'queues', 'retries are unbounded')

		expect(target).toEqual({
			heading: 'queues',
			quote: {
				exact: 'retries are unbounded',
				prefix: '\nToday ',
				suffix: ', which can flood the dead-lette'
			},
			position: { start: 7, end: 28 }
		})
	})

	it('finds an unchanged quote where it was', () => {
		const target = select(PAGE, 'queues', 'retries are unbounded')

		expect(resolveAnchor(target, PAGE)).toEqual({
			heading: 'queues',
			start: 7,
			end: 28,
			method: 'exact'
		})
	})

	it('tells repeated words apart by their surroundings', () => {
		const target = select(PAGE, 'queues', 'Retries are')
		const found = resolveAnchor(target, PAGE)

		expect(found.start).toBe(target.position.start)
		expect(PAGE[1].text.slice(found.end, found.end + 7)).toBe(' logged')
	})

	it('follows the quote when text is added before it', () => {
		const target = select(PAGE, 'queues', 'retries are unbounded')
		const edited = PAGE.map((s) =>
			s.heading === 'queues' ? { ...s, text: `\nA new opening sentence.${s.text}` } : s
		)
		const found = resolveAnchor(target, edited)

		expect(quoted(edited, found)).toBe('retries are unbounded')
		expect(found.method).toBe('exact')
	})

	it('finds the quote on the page when its heading was renamed', () => {
		const target = select(PAGE, 'queues', 'flood the dead-letter queue')
		const edited = PAGE.map((s) => (s.heading === 'queues' ? { ...s, heading: 'retry-queues' } : s))
		const found = resolveAnchor(target, edited)

		expect(found).toEqual(expect.objectContaining({ heading: 'retry-queues', method: 'page' }))
		expect(quoted(edited, found)).toBe('flood the dead-letter queue')
	})

	it('finds a lightly reworded quote by fuzzy matching', () => {
		const target = select(PAGE, 'queues', 'which can flood the dead-letter queue')
		const edited = PAGE.map((s) =>
			s.heading === 'queues'
				? { ...s, text: s.text.replace('which can flood', 'which may flood') }
				: s
		)
		const found = resolveAnchor(target, edited)

		expect(found.method).toBe('fuzzy')
		expect(quoted(edited, found)).toBe('which may flood the dead-letter queue')
	})

	it('does not re-attach a deleted list item to its similar neighbour', () => {
		const list = [
			{
				heading: 'tasks',
				text: '\nBuild split command for CLI\nBuild clean command for CLI\nBuild export command for CLI\n'
			}
		]
		const target = select(list, 'tasks', 'Build clean command for CLI')
		const edited = [{ ...list[0], text: list[0].text.replace('Build clean command for CLI\n', '') }]

		expect(resolveAnchor(target, edited)).toBeNull()
	})

	it('does not re-attach a deleted list item whose neighbour only shares a word ending', () => {
		const list = [
			{
				heading: 'extension-points',
				text:
					'\nThe architecture has several extension points:\n' +
					'New Importers: Add support for new input formats by creating new importers\n' +
					'New Exporters: Add support for new output formats by creating new exporters\n' +
					'Book Processors: Create new processors that transform the Book format\n'
			}
		]
		const deleted = 'New Exporters: Add support for new output formats by creating new exporters\n'
		const target = select(list, 'extension-points', 'Add support for new output')
		const edited = [{ ...list[0], text: list[0].text.replace(deleted, '') }]

		expect(resolveAnchor(target, edited)).toBeNull()
	})

	it('does not fuzzy-match similar wording in another section', () => {
		const target = select(PAGE, 'settlement', 'Retries are not used here')
		const edited = PAGE.map((s) =>
			s.heading === 'settlement' ? { ...s, text: '\nSettlement runs nightly.\n' } : s
		)

		expect(resolveAnchor(target, edited)).toBeNull()
	})

	it('reports nothing (orphaned) when the quoted text is gone', () => {
		const target = select(PAGE, 'queues', 'retries are unbounded')
		const edited = PAGE.map((s) =>
			s.heading === 'queues' ? { ...s, text: '\nQueues were replaced by a stream.\n' } : s
		)

		expect(resolveAnchor(target, edited)).toBeNull()
	})
})
