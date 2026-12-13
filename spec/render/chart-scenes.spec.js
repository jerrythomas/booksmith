import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import { JSDOM } from 'jsdom'
import { createRenderer } from '../../src/render/pipeline.js'
import { sanitizeNode } from '../../src/render/sanitize.js'

const ROWS = [
	{ m: 'A', v: 3 },
	{ m: 'B', v: 5 },
	{ m: 'C', v: 4 },
	{ m: 'D', v: 2 }
]
const BARS = { caption: 'Bars', data: ROWS, x: 'm', y: 'v', geoms: [{ type: 'bar' }] }
const fence = (chart) => `\`\`\`chart\n${JSON.stringify(chart)}\n\`\`\``

function render(item, assets = []) {
	const book = { contents: [item], assets }
	const result = createRenderer({ target: 'site', book, mermaid: { command: null } }).render(item)
	return new JSDOM(`<body>${result.html}</body>`).window.document
}

const reveals = (root) =>
	[...root.querySelectorAll('[data-reveal]')].map((mark) => [
		mark.tagName.toLowerCase(),
		mark.getAttribute('data-reveal'),
		mark.getAttribute('data-reveal-step')
	])

describe('charts in emaki scenes', () => {
	it('build up as the scene arrives: each bar rises in its own step', () => {
		const doc = render({
			id: 'story',
			file: 'story.md',
			layout: 'emaki',
			content: `::::scene{#sales}\n## Sales\n\n${fence(BARS)}\n::::`
		})

		expect(reveals(doc.querySelector('#sales figure.chart'))).toEqual([
			['rect', 'rise', '0'],
			['rect', 'rise', '1'],
			['rect', 'rise', '2'],
			['rect', 'rise', '3']
		])
	})

	it('fade their lines in and raise their points, in drawing order', () => {
		const chart = { ...BARS, geoms: [{ type: 'line' }, { type: 'point' }] }
		const doc = render({
			id: 'story',
			file: 'story.md',
			layout: 'emaki',
			content: `:::scene{#trend}\n${fence(chart)}\n:::`
		})
		const marks = reveals(doc.querySelector('#trend'))

		expect(marks[0]).toEqual(['path', 'fade', '0'])
		expect(marks.slice(1).map(([tag, kind]) => `${tag} ${kind}`)).toEqual([
			'circle rise',
			'circle rise',
			'circle rise',
			'circle rise'
		])
	})

	it('can be a scene chart or a layer chart in a JSON story', () => {
		const story = {
			scenes: [
				{ id: 'one', chart: BARS },
				{ id: 'two', layers: [{ x: 0.5, y: 0.1, chart: { ...BARS, caption: 'Inset' } }] }
			]
		}
		const doc = render({ id: 'story', file: 'story.md', emaki: 'story.json', content: '' }, [
			{ file: 'story.json', content: JSON.stringify(story) }
		])

		expect(reveals(doc.querySelector('#one figure.chart'))).toHaveLength(4)
		expect(doc.querySelector('#two .emaki-layer figure.chart svg')).not.toBeNull()
	})

	it('stop counting steps at 11', () => {
		const data = Array.from({ length: 15 }, (_, index) => ({ m: `M${index}`, v: index + 1 }))
		const doc = render({
			id: 'story',
			file: 'story.md',
			layout: 'emaki',
			content: `:::scene{#many}\n${fence({ ...BARS, data })}\n:::`
		})

		expect(
			reveals(doc)
				.map(([, , step]) => step)
				.slice(-4)
		).toEqual(['11', '11', '11', '11'])
	})
})

describe('charts on ordinary pages', () => {
	it('are drawn complete, with nothing to reveal', () => {
		const doc = render({ id: 'page', file: 'page.md', content: fence(BARS) })

		expect(reveals(doc)).toEqual([])
	})
})

describe('reveal steps', () => {
	it('pass the sanitiser only as whole numbers from 0 to 11', () => {
		const svg = (step) => ({
			type: 'element',
			tagName: 'svg',
			properties: {},
			children: [
				{
					type: 'element',
					tagName: 'rect',
					properties: { dataReveal: 'rise', dataRevealStep: step },
					children: []
				}
			]
		})
		const step = (value) => sanitizeNode(svg(value)).children[0].properties.dataRevealStep

		expect(step('7')).toBe('7')
		expect(step('12')).toBeUndefined()
		expect(step('2;x')).toBeUndefined()
	})

	it('are staggered by the site stylesheet', () => {
		const css = fs.readFileSync(path.resolve('src', 'assets', 'viewer', 'viewer.css'), 'utf8')

		expect(css).toMatch(/\[data-reveal-step="?3"?\]/)
	})
})
