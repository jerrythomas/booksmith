import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import { JSDOM } from 'jsdom'
import { loadBook } from '../../src/core/io.js'
import { validateBook } from '../../src/core/book.js'
import { createRenderer } from '../../src/render/pipeline.js'
import { buildSearchIndex, loadSearchIndex, search } from '../../src/search/index.js'

const DIRECTIVES = path.join('spec', 'fixtures', 'emaki-story')
const JSON_STORY = path.join('spec', 'fixtures', 'emaki-json')

async function renderStory(folder) {
	const book = await loadBook(folder)
	const renderer = createRenderer({ target: 'site', book, mermaid: { command: null } })
	return { book, result: renderer.render(book.contents[0]) }
}

/** An in-memory book: a story page with the given story JSON, and a page linking into it. */
function storyBook(story, extra = {}) {
	return {
		metadata: { title: 'Story' },
		contents: [
			{ id: 'story', file: 'story.md', title: 'Story', emaki: 'story.json', content: '' },
			{ id: 'notes', file: 'notes.md', title: 'Notes', content: '[the end](story.md#end)' },
			...(extra.contents ?? [])
		],
		assets: [{ file: 'story.json', content: JSON.stringify(story) }, ...(extra.assets ?? [])]
	}
}

const render = (book, id, target = 'site') =>
	createRenderer({ target, book, mermaid: { command: null } }).render(
		book.contents.find((item) => item.id === id)
	)

describe('JSON emaki stories', () => {
	it('render exactly as the same story written with directives', async () => {
		const directive = await renderStory(DIRECTIVES)
		const json = await renderStory(JSON_STORY)

		expect(json.result.html).toBe(directive.result.html)
		expect(json.result.scenes).toEqual(directive.result.scenes)
		expect(json.result.warnings).toEqual([])
	})

	it('are emaki pages without saying layout: emaki', async () => {
		const { result } = await renderStory(JSON_STORY)

		expect(result.scenes.map((scene) => scene.id)).toEqual(['dawn', 'river', 'castle'])
	})

	it('are searchable by their scene text', async () => {
		const book = await loadBook(JSON_STORY)
		const hits = search(loadSearchIndex(buildSearchIndex(book)), 'lantern finally')

		expect(hits.map((hit) => hit.route.split('#')[0])).toContain('/')
	})

	it('give other pages scenes to link to', () => {
		const book = storyBook({
			scenes: [
				{ id: 'start', text: 'Begin.' },
				{ id: 'end', text: 'Fin.' }
			]
		})

		expect(render(book, 'notes').brokenLinks).toEqual([])
	})

	it('that break the schema warn with the path of each problem and render a notice', () => {
		const book = storyBook({
			scenes: [
				{ id: 'start', layers: [{ x: 3, y: 0.2, text: 'Heron' }] },
				{ id: 'start', width: 'wide', choices: { options: [{ label: 'On', to: 'nowhere' }] } },
				{ text: 'No id' }
			]
		})
		const result = render(book, 'story')
		const messages = result.warnings.map((warning) => warning.message)

		expect(messages).toEqual([
			'story.json: scenes[0].layers[0].x must be a number from 0 to 1',
			'story.json: scenes[1].id "start" is used by an earlier scene',
			'story.json: scenes[1].width must be a number from 0.5 to 10',
			'story.json: scenes[1].choices.options[0].to "nowhere" is not a scene of the story',
			'story.json: scenes[2].id is required (letters, digits, - and _)'
		])
		expect(result.scenes).toEqual([])
		expect(new JSDOM(result.html).window.document.body.textContent).toMatch(/could not be read/)
	})

	it('naming a missing file report a broken link', () => {
		const book = storyBook({ scenes: [] })
		book.assets = []

		expect(render(book, 'story').brokenLinks).toEqual([
			{ from: 'story', href: 'story.json', reason: 'file-not-found' }
		])
	})

	it('are checked by validate', () => {
		const book = storyBook({ scenes: [{ id: 'start', transition: 'spin' }] })
		const messages = validateBook(book).warnings.map((warning) => warning.message)

		expect(messages).toContain(
			'story.json: scenes[0].transition must be one of fade, parallax, none'
		)
	})

	it('are described by a published JSON Schema', () => {
		const schema = JSON.parse(
			fs.readFileSync(path.resolve('src', 'assets', 'emaki.schema.json'), 'utf8')
		)
		const scene = schema.$defs.scene

		expect(schema.$schema).toBe('https://json-schema.org/draft/2020-12/schema')
		expect(schema.required).toEqual(['scenes'])
		expect(scene.required).toEqual(['id'])
		expect(Object.keys(scene.properties)).toEqual(
			expect.arrayContaining([
				'id',
				'bg',
				'width',
				'transition',
				'text',
				'chart',
				'layers',
				'choices'
			])
		)
	})
})
