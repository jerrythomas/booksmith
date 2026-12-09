import { buildViewer } from './build-viewer.js'

/** Vitest global setup: rebuild the viewer so specs never test a stale bundle. */
export default async function setup() {
	await buildViewer()
}
