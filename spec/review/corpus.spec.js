import { describe, it, expect, beforeAll } from 'vitest'
import { loadBook } from '../../src/core/io.js'
import { createRenderer } from '../../src/render/pipeline.js'
import { hastSections } from '../../src/review/sections.js'
import { createSelector, resolveAnchor } from '../../src/review/anchor.js'

/**
 * M3 success measure: 40 annotations on this repo's docs/, re-anchored after scripted edits
 * elsewhere in the same files (≥ 95 %), and all orphaned once their quoted text is deleted.
 */
const SIZE = 40

const count = (text, part) => text.split(part).length - 1

/** The five-word run a third of the way into a section, if it is unique on the page and source. */
function candidate(item, section, pageText) {
	const runs = [...section.text.matchAll(/[A-Za-z][\w'-]*(?: [A-Za-z][\w'-]*){4}/g)]
	const pick = runs[Math.floor(runs.length / 3)]
	const unique = pick && count(pageText, pick[0]) === 1 && count(item.content, pick[0]) === 1
	return unique ? createSelector(section, pick.index, pick.index + pick[0].length) : null
}

/** Up to `limit` quotes per page. */
function quotesFor(item, sections, limit) {
	const pageText = sections.map((s) => s.text).join('\n')
	return sections
		.map((section) => candidate(item, section, pageText))
		.filter(Boolean)
		.slice(0, limit)
		.map((target) => ({ item, target }))
}

/** Edits away from any quote: a paragraph at the top, before every heading, and at the end. */
const editElsewhere = (content) =>
	`Inserted at the top for the anchoring test.\n\n${content.replace(
		/^(#{2,6} )/gm,
		'An inserted paragraph before this heading.\n\n$1'
	)}\n\nAppended at the end for the anchoring test.\n`

/** Deletes the source line holding the quote. */
const deleteQuote = (content, exact) =>
	content
		.split('\n')
		.filter((line) => !line.includes(exact))
		.join('\n')

describe('re-anchoring corpus (docs/)', () => {
	let annotations
	let render

	beforeAll(async () => {
		const book = await loadBook('docs')
		const renderer = createRenderer({ target: 'site', book, mermaid: { command: null } })
		render = (item, content) => hastSections(renderer.render({ ...item, content }).hast)

		const pages = book.contents.map((item) => ({ item, sections: render(item, item.content) }))
		annotations = []
		for (let perPage = 1; annotations.length < SIZE && perPage < 50; perPage++) {
			annotations = pages.flatMap(({ item, sections }) => quotesFor(item, sections, perPage))
		}
		annotations = annotations.slice(0, SIZE)
	})

	it(`collects ${SIZE} annotations across the docs`, () => {
		expect(annotations).toHaveLength(SIZE)
		expect(new Set(annotations.map((a) => a.item.id)).size).toBeGreaterThan(3)
	})

	it('re-anchors at least 95% after edits elsewhere in the same files', () => {
		// the edits depend only on the page, so each page is rendered once, not once per annotation
		const edited = new Map()
		const editedSections = (item) => {
			if (!edited.has(item.id)) edited.set(item.id, render(item, editElsewhere(item.content)))
			return edited.get(item.id)
		}
		const found = annotations.filter(({ item, target }) => {
			const sections = editedSections(item)
			const match = resolveAnchor(target, sections)
			const section = match && sections.find((s) => s.heading === match.heading)
			return section?.text.slice(match.start, match.end) === target.quote.exact
		})

		expect(found.length / SIZE).toBeGreaterThanOrEqual(0.95)
	})

	it('orphans every annotation whose quoted text was deleted', () => {
		const resolved = annotations.filter(({ item, target }) => {
			const sections = render(item, deleteQuote(item.content, target.quote.exact))
			return resolveAnchor(target, sections) !== null
		})

		expect(resolved.map(({ target }) => target.quote.exact)).toEqual([])
	})
})
