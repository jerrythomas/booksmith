import { describe, it, expect } from 'vitest'
import { JSDOM } from 'jsdom'
import { createRenderer } from '../../src/render/pipeline.js'

const ART = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50">
<script>alert(1)</script>
<circle cx="10" cy="10" r="5" data-reveal="rise" onclick="alert(1)"/>
<rect width="100" height="50" data-reveal="explode"/>
</svg>`

const STORY = `# The keeper

::::scene{#dawn bg=art/dawn.svg width=2 transition=fade}
## Dawn

The lantern keeper wakes.

:::layer{x=.6 y=.2 depth=.5}
A heron.
:::
::::

:::scene{#river}
The river runs at 10:30, see :smile here.

:::choice[Where now?]
- [Cross the bridge](#castle)
- [[dawn]]
:::
:::

:::scene{#castle width=abc transition=spin bg-alt="A castle"}
The end.
:::
`

/** A book with one emaki story, an ordinary page and the story's art. */
function storyBook(extra = {}) {
	return {
		contents: [
			{ id: 'story', file: 'story.md', layout: 'emaki', content: STORY, ...extra },
			{
				id: 'plain',
				file: 'plain.md',
				content: '# Plain\n\n:::scene{#dawn}\nNot a scene.\n:::\n\n[back](story.md#castle)'
			}
		],
		assets: [{ file: 'art/dawn.svg', content: ART }]
	}
}

const render = (id, target = 'site', book = storyBook()) =>
	createRenderer({ target, book, mermaid: { command: null } }).render(
		book.contents.find((item) => item.id === id)
	)

const dom = (html) => new JSDOM(`<body>${html}</body>`).window.document

describe('emaki pages', () => {
	it('render each scene as a section with its id, in order', () => {
		const doc = dom(render('story').html)

		expect([...doc.querySelectorAll('section.emaki-scene')].map((scene) => scene.id)).toEqual([
			'dawn',
			'river',
			'castle'
		])
	})

	it('keep every id on the page unique when a heading matches its scene', () => {
		const ids = [...dom(render('story').html).querySelectorAll('[id]')].map((node) => node.id)

		expect(ids).toContain('dawn')
		expect(new Set(ids).size).toBe(ids.length)
	})

	it('list the scenes with a title and the background as thumbnail', () => {
		expect(render('story').scenes).toEqual([
			{ id: 'dawn', title: 'Dawn', thumb: '/art/dawn.svg' },
			{ id: 'river', title: 'river', thumb: null },
			{ id: 'castle', title: 'castle', thumb: null }
		])
	})

	it('inline the sanitised background, keeping valid data-reveal markers', () => {
		const result = render('story')
		const bg = dom(result.html).querySelector('#dawn > .emaki-bg > svg')

		expect(bg).not.toBeNull()
		expect(bg.querySelector('script')).toBeNull()
		expect(bg.querySelector('circle').getAttribute('data-reveal')).toBe('rise')
		expect(bg.querySelector('circle').hasAttribute('onclick')).toBe(false)
		expect(bg.querySelector('rect').hasAttribute('data-reveal')).toBe(false)
		expect(result.assets).toContain('art/dawn.svg')
	})

	it('size scenes and place layers from validated attributes only', () => {
		const doc = dom(render('story').html)

		expect(doc.getElementById('dawn').getAttribute('style')).toBe('--width:2')
		expect(doc.getElementById('dawn').dataset.transition).toBe('fade')
		expect(doc.querySelector('#dawn .emaki-layer').getAttribute('style')).toBe(
			'--x:0.6;--y:0.2;--depth:0.5'
		)
		// invalid values fall back to the defaults
		expect(doc.getElementById('castle').getAttribute('style')).toBe('--width:1')
		expect(doc.getElementById('castle').dataset.transition).toBe('parallax')
	})

	it('render choices as links to scenes, and [[id]] as a link labelled with the id', () => {
		const result = render('story')
		const choice = dom(result.html).querySelector('#river .emaki-choice')

		expect(choice.querySelector('.emaki-choice-prompt').textContent).toBe('Where now?')
		expect(
			[...choice.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')])
		).toEqual([
			['Cross the bridge', '#castle'],
			['dawn', '#dawn']
		])
		expect(result.brokenLinks).toEqual([])
	})

	it('report a choice that leads to no scene as a broken link', () => {
		const book = storyBook({
			content: ':::scene{#a}\n:::choice\n- [Lost](#nowhere)\n- [[gone]]\n:::\n:::'
		})

		expect(render('story', 'site', book).brokenLinks).toEqual([
			{ from: 'story', href: '#nowhere', reason: 'fragment-not-found' },
			{ from: 'story', href: '#gone', reason: 'fragment-not-found' }
		])
	})

	it('put other directives back as the text they were written as', () => {
		expect(dom(render('story').html).getElementById('river').textContent).toContain(
			'at 10:30, see :smile here.'
		)
	})

	it('give a scene without an id a numbered one', () => {
		const book = storyBook({
			content: ':::scene\nOne\n:::\n\n:::scene{id="no spaces allowed"}\nTwo\n:::'
		})

		expect(render('story', 'site', book).scenes.map((scene) => scene.id)).toEqual([
			'scene-1',
			'scene-2'
		])
	})

	it('render the same scenes for the EPUB target, as XHTML', () => {
		const { html } = render('story', 'epub')

		expect(html).toContain('<section class="emaki-scene" id="dawn"')
		expect(html).toMatch(/<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
	})
})

describe('directive syntax on ordinary pages', () => {
	it('stays text, and links into a story scene are checked', () => {
		const result = render('plain')

		expect(dom(result.html).querySelector('section')).toBeNull()
		expect(result.html).toContain(':::scene{#dawn}')
		expect(result.scenes).toEqual([])
		expect(result.brokenLinks).toEqual([])
	})
})
