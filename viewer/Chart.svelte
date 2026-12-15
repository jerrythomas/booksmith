<script>
	import { FacetPlot, PlotChart } from '@rokkit/chart'

	/**
	 * One static chart for the build-time renderer (src/render/charts.js): a Rokkit spec-driven
	 * plot at a fixed size with animation, tooltips and zoom off. A pie or radar (every geom polar)
	 * has no cartesian axes or grid unless the spec asks for them.
	 *
	 * A spec with `facet` draws small multiples with Rokkit's FacetPlot: one plot per value of
	 * `facet.by`, all on the same scales (stacked specs up to the tallest stack), each under a
	 * title; charts.js composes the panels into one SVG.
	 */
	let { spec, data, width, height } = $props()

	const POLAR = new Set(['arc', 'radar'])
	const polar = $derived(
		(spec.geoms ?? []).length > 0 && spec.geoms.every((geom) => POLAR.has(geom.type))
	)

	const panelCount = $derived(
		spec.facet ? new Set(data.map((row) => String(row[spec.facet.by]))).size : 0
	)
	const columns = $derived(Math.max(1, spec.facet?.cols ?? Math.min(panelCount, 3)))
	const rows = $derived(Math.max(1, Math.ceil(panelCount / columns)))
</script>

{#if spec.facet}
	<FacetPlot
		spec={{ ...spec, data, facet: { ...spec.facet, cols: columns } }}
		{width}
		panelHeight={Math.floor(height / rows)}
		mode="light"
		axes={spec.axes ?? true}
		grid={spec.grid ?? true}
		animate={false}
		tooltip={false}
		zoom={false}
		selectable={false}
	/>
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
