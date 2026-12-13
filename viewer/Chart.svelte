<script>
	import { PlotChart } from '@rokkit/chart'

	/**
	 * One static chart for the build-time renderer (src/render/charts.js): a Rokkit spec-driven
	 * plot at a fixed size with animation, tooltips and zoom off.
	 */
	let { spec, data, width, height } = $props()
</script>

<PlotChart
	{spec}
	{data}
	{width}
	{height}
	mode="light"
	animate={false}
	tooltip={false}
	zoom={false}
	selectable={false}
/>
