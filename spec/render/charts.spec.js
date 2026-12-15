import { describe, it, expect, vi } from 'vitest'
import { toHtml } from 'hast-util-to-html'
import { visit } from 'unist-util-visit'
import { renderChart } from '../../src/render/charts.js'

/** Elements of a tag name (with an attribute, for `tag[attr]`) in a hast tree. */
function selectAll(selector, tree) {
	const [, tag, attribute] = selector.match(/^(\w+)(?:\[(\w+)\])?$/)
	const found = []
	visit(tree, 'element', (node) => {
		if (node.tagName === tag && (!attribute || node.properties[attribute] !== undefined))
			found.push(node)
	})
	return found
}

const SALES = [
	{ month: 'Jan', sales: 120 },
	{ month: 'Feb', sales: 150 },
	{ month: 'Mar', sales: 90 }
]
const BAR = { x: 'month', y: 'sales', geoms: [{ type: 'bar' }] }

describe('chart renderer', () => {
	it('draws a bar chart as a static SVG with one bar per row', () => {
		const svg = renderChart({ spec: BAR, data: SALES })

		expect(svg.tagName).toBe('svg')
		expect(selectAll('rect[fill]', svg).filter((rect) => rect.properties.height > 0)).toHaveLength(
			3
		)
		expect(svg.properties.viewBox).toMatch(/^0 0 \d+ \d+$/)
	})

	it('needs no stylesheet and runs no script', () => {
		const html = toHtml(renderChart({ spec: BAR, data: SALES }))

		expect(html).not.toMatch(/<script|<style|class=|on\w+=/i)
	})

	it('draws axes, grid and labels in the text colour so they follow the theme', () => {
		const svg = renderChart({ spec: BAR, data: SALES })
		const html = toHtml(svg)

		expect(selectAll('text', svg).map((text) => text.children[0]?.value)).toEqual(
			expect.arrayContaining(['Jan', 'Feb', 'Mar'])
		)
		expect(html).toContain('currentColor')
		expect(html).not.toMatch(/var\(--/)
	})

	it('keeps grid lines faint and dashed, as the chart styles them', () => {
		const lines = toHtml(renderChart({ spec: BAR, data: SALES })).match(/<line [^>]*>/g)
		const grid = lines.filter((line) => line.includes('stroke-dasharray="2 4"'))

		expect(grid.length).toBeGreaterThan(3)
		for (const line of grid)
			expect(Number(line.match(/opacity="([\d.]+)"/)[1])).toBeLessThanOrEqual(0.3)
	})

	it('falls back to the default size when none is given', () => {
		const svg = renderChart({ spec: BAR, data: SALES, width: undefined, height: undefined })

		expect(svg.properties.viewBox).toBe('0 0 640 400')
	})

	it('draws a pie as one slice per row, without axes or grid', () => {
		const mix = [
			{ cargo: 'Containers', share: 46 },
			{ cargo: 'Bulk', share: 28 },
			{ cargo: 'Fuel', share: 26 }
		]
		const svg = renderChart({
			spec: { fill: 'cargo', geoms: [{ type: 'arc', props: { theta: 'share' } }] },
			data: mix
		})
		const slices = selectAll('path', svg).filter((path) => (path.properties.d ?? '').includes('A'))

		expect(slices).toHaveLength(3)
		expect(selectAll('line', svg)).toHaveLength(0)
	})

	it('draws a radar on its own spokes, without cartesian axes', () => {
		const scores = ['Depth', 'Cranes', 'Rail'].map((axis, i) => ({ axis, score: i + 2, port: 'A' }))
		const svg = renderChart({
			spec: {
				x: 'axis',
				y: 'score',
				color: 'port',
				geoms: [{ type: 'radar', options: { axes: ['Depth', 'Cranes', 'Rail'] } }]
			},
			data: scores
		})
		const labels = selectAll('text', svg).map((node) => node.children[0]?.value)

		expect(labels.filter((label) => label === 'Depth')).toHaveLength(1)
	})

	it('composes small multiples into one SVG, a titled panel per value', () => {
		const rows = ['North', 'South', 'East'].flatMap((quay) =>
			['Jan', 'Feb'].map((month, i) => ({ quay, month, ships: i + 1 }))
		)
		const svg = renderChart({
			spec: { x: 'month', y: 'ships', facet: { by: 'quay', cols: 3 }, geoms: [{ type: 'bar' }] },
			data: rows,
			width: 600,
			height: 240
		})
		const panels = svg.children.filter((child) => child.tagName === 'svg')
		const titles = svg.children
			.filter((child) => child.tagName === 'text')
			.map((node) => node.children[0]?.value)

		expect(panels).toHaveLength(3)
		expect(titles).toEqual(['North', 'South', 'East'])
		expect(panels.map((panel) => Number(panel.properties.x))).toEqual([0, 200, 400])
		expect(
			selectAll('rect', svg).filter((rect) => Number(rect.properties.height) > 0)
		).toHaveLength(6)
	})

	it('scales stacked small multiples to the stacked totals, so every bar stays in its panel', () => {
		const rows = ['North', 'South'].flatMap((quay) =>
			['Jan', 'Feb'].flatMap((month) =>
				['bulk', 'box'].map((kind, k) => ({ quay, month, kind, ships: 2 + k }))
			)
		)
		const svg = renderChart({
			spec: {
				x: 'month',
				y: 'ships',
				fill: 'kind',
				stack: true,
				facet: { by: 'quay', cols: 2 },
				geoms: [{ type: 'bar' }]
			},
			data: rows,
			width: 600,
			height: 240
		})
		const bars = selectAll('rect', svg).filter((rect) => rect.properties.role === 'graphics-symbol')

		expect(bars).toHaveLength(8)
		expect(bars.filter((bar) => Number(bar.properties.y) < 0)).toEqual([])
	})

	it('stacks a stacked spec in every small multiple: one column per month, segments one on another', () => {
		const rows = ['North', 'South'].flatMap((quay) =>
			['Jan', 'Feb'].flatMap((month) =>
				['bulk', 'box'].map((kind, k) => ({ quay, month, kind, ships: 2 + k }))
			)
		)
		const svg = renderChart({
			spec: {
				x: 'month',
				y: 'ships',
				fill: 'kind',
				stack: true,
				facet: { by: 'quay', cols: 2 },
				geoms: [{ type: 'bar' }]
			},
			data: rows,
			width: 600,
			height: 240
		})
		const bars = selectAll('rect', svg)
			.filter((rect) => rect.properties.role === 'graphics-symbol')
			.map(({ properties }) => ({
				x: Number(properties.x),
				y: Number(properties.y),
				height: Number(properties.height)
			}))
		const panels = [bars.slice(0, 4), bars.slice(4)]

		for (const panel of panels) {
			const columns = Map.groupBy(panel, (bar) => bar.x)
			expect(columns.size).toBe(2)
			for (const segments of columns.values()) {
				const [lower, upper] = segments.toSorted((a, b) => b.y - a.y)
				expect(upper.y + upper.height).toBeCloseTo(lower.y, 5)
			}
		}
	})

	it('keeps number-like labels as categories: a heatmap of hours "06"… draws every cell', () => {
		const rows = ['06', '09', '12', '15'].flatMap((hour) =>
			['Mon', 'Tue'].map((day, i) => ({ hour, day, arrivals: i + 1 }))
		)
		const svg = renderChart({
			spec: { x: 'hour', y: 'day', fill: 'arrivals', geoms: [{ type: 'heatmap' }] },
			data: rows
		})
		const cells = selectAll('rect', svg).filter((rect) => rect.properties.fill !== 'none')
		const labels = selectAll('text', svg).map((node) => node.children[0]?.value)

		expect(cells.filter((cell) => Number(cell.properties.width) > 0)).toHaveLength(8)
		expect(labels).toEqual(expect.arrayContaining(['06', '09', '12', '15']))
	})

	it('draws a line chart as a path', () => {
		const svg = renderChart({ spec: { ...BAR, geoms: [{ type: 'line' }] }, data: SALES })

		expect(selectAll('path', svg).some((path) => (path.properties.d ?? '').length > 10)).toBe(true)
	})

	it('gives the same SVG for the same chart', () => {
		const one = toHtml(renderChart({ spec: BAR, data: SALES, width: 500, height: 300 }))
		const two = toHtml(renderChart({ spec: BAR, data: SALES, width: 500, height: 300 }))

		expect(one).toBe(two)
		expect(one).toContain('viewBox="0 0 500 300"')
	})

	it("leaves Node's globals alone", () => {
		renderChart({ spec: BAR, data: SALES })

		expect(typeof globalThis.document).toBe('undefined')
		expect(typeof globalThis.window).toBe('undefined')
	})

	it("keeps the chart library's console messages out of the build's output", () => {
		const spies = ['log', 'info', 'warn', 'error'].map((name) =>
			vi.spyOn(console, name).mockImplementation(() => {})
		)
		const scores = ['Depth', 'Cranes', 'Rail'].map((axis, i) => ({ axis, score: i + 2 }))

		renderChart({ spec: { x: 'axis', y: 'score', geoms: [{ type: 'radar' }] }, data: scores })

		const calls = spies.reduce((total, spy) => total + spy.mock.calls.length, 0)
		spies.forEach((spy) => spy.mockRestore())
		expect(calls).toBe(0)
	})

	it('explains input it cannot draw', () => {
		expect(() => renderChart({ spec: { ...BAR, geoms: 'bar' }, data: SALES })).toThrow(/geoms/)
		expect(() => renderChart({ spec: BAR, data: 'not rows' })).toThrow(/data/)
	})
})
