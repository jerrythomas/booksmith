/**
 * The build-time chart renderer's bundle (built by scripts/build-viewer.js as chart.js): it runs
 * inside a jsdom window (src/render/charts.js), never in a reader's browser, and exposes one
 * function on that window.
 */
import { mount, flushSync, unmount } from 'svelte'
import Chart from './Chart.svelte'

window.booksmithChart = {
	/**
	 * Mounts a chart into a target element and settles it.
	 *
	 * @param {Element} target - Where to draw
	 * @param {{ spec: Object, data: Array<Object>, width: number, height: number }} props - Chart
	 * @returns {() => void} - Unmounts it
	 */
	render(target, props) {
		const app = mount(Chart, { target, props })
		flushSync()
		return () => unmount(app)
	}
}
