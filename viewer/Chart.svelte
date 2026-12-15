<script>
	import { PlotChart } from '@rokkit/chart'

	/**
	 * One static chart for the build-time renderer (src/render/charts.js): a Rokkit spec-driven
	 * plot at a fixed size with animation, tooltips and zoom off. A pie or radar (every geom polar)
	 * has no cartesian axes or grid unless the spec asks for them.
	 *
	 * A spec with `facet` draws small multiples: one plot per value of `facet.by`, all on the same
	 * scales — categories in one order, values from zero (or below, for negative data) to the
	 * largest, or to the largest stacked total when the spec stacks — each under a title;
	 * charts.js composes the panels into one SVG. (Rokkit's FacetPlot passes each panel only x, y,
	 * color and geoms, so stacking and the other spec options would be lost.)
	 */
	let { spec, data, width, height } = $props()

	const POLAR = new Set(['arc', 'radar'])
	const polar = $derived(
		(spec.geoms ?? []).length > 0 && spec.geoms.every((geom) => POLAR.has(geom.type))
	)

	const panels = $derived.by(() => {
		if (!spec.facet) return []
		const groups = new Map()
		for (const row of data) {
			const key = String(row[spec.facet.by])
			if (!groups.has(key)) groups.set(key, [])
			groups.get(key).push(row)
		}
		return [...groups.entries()]
	})
	const columns = $derived(Math.max(1, spec.facet?.cols ?? Math.min(panels.length, 3)))
	const rows = $derived(Math.max(1, Math.ceil(panels.length / columns)))
	/** Each stacked bar's lowest and highest ends: negative and positive values stack apart. */
	function stackedEnds(rows) {
		const ends = new Map()
		for (const row of rows) {
			const value = Number(row[spec.y])
			if (!Number.isFinite(value)) continue
			const key = JSON.stringify([row[spec.facet.by], row[spec.x]])
			const [low, high] = ends.get(key) ?? [0, 0]
			ends.set(key, value < 0 ? [low + value, high] : [low, high + value])
		}
		return [...ends.values()].flat()
	}
	const values = $derived(
		spec.stack
			? stackedEnds(data)
			: data.map((row) => Number(row[spec.y])).filter(Number.isFinite)
	)
	const shared = $derived({
		...spec,
		facet: undefined,
		xDomain: spec.xDomain ?? [...new Set(data.map((row) => row[spec.x]))],
		yDomain: spec.yDomain ?? [Math.min(0, ...values), Math.max(0, ...values)]
	})
</script>

{#if spec.facet}
	{#each panels as [title, rowsOf] (title)}
		<div data-facet-panel>
			<div data-facet-title>{title}</div>
			<PlotChart
				spec={shared}
				data={rowsOf}
				width={Math.floor(width / columns)}
				height={Math.floor(height / rows)}
				mode="light"
				axes={spec.axes ?? true}
				grid={spec.grid ?? true}
				animate={false}
				tooltip={false}
				zoom={false}
				selectable={false}
			/>
		</div>
	{/each}
{:else}
	<PlotChart
		{spec}
		{data}
		{width}
		{height}
		mode="light"
		axes={spec.axes ?? !polar}
		grid={spec.grid ?? !polar}
		animate={false}
		tooltip={false}
		zoom={false}
		selectable={false}
	/>
{/if}
