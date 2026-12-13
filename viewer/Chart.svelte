<script>
	import { PlotChart } from '@rokkit/chart'

	/**
	 * One static chart for the build-time renderer (src/render/charts.js): a Rokkit spec-driven
	 * plot at a fixed size with animation, tooltips and zoom off. A pie (every geom an arc) has no
	 * axes or grid unless the spec asks for them.
	 */
	let { spec, data, width, height } = $props()

	const polar = $derived(
		(spec.geoms ?? []).length > 0 && spec.geoms.every((geom) => geom.type === 'arc')
	)
</script>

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
