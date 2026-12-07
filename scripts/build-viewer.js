/**
 * Builds the reader viewer into src/assets/viewer/: server.js (server render, Svelte bundled in),
 * viewer.js and viewer.css (browser). Run with `bun run build:viewer`; the test suite runs it
 * before every test run and prepublishOnly runs it before publishing.
 */
import path from 'path'
import { fileURLToPath } from 'url'
import { build } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import UnoCSS from 'unocss/vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const viewer = path.join(root, 'viewer')
const outDir = path.join(root, 'src', 'assets', 'viewer')

const shared = { root: viewer, configFile: false, logLevel: 'warn' }

/** Server build: one self-contained ES module exporting renderPage. */
function serverBuild() {
	return build({
		...shared,
		plugins: [svelte()],
		ssr: { noExternal: true },
		build: {
			ssr: path.join(viewer, 'entry-server.js'),
			outDir,
			emptyOutDir: false,
			rollupOptions: { output: { entryFileNames: 'server.js', format: 'es' } }
		}
	})
}

/** Browser build: hydration bundle plus the UnoCSS/Rokkit stylesheet. */
function clientBuild() {
	return build({
		...shared,
		plugins: [svelte(), UnoCSS({ configFile: path.join(viewer, 'uno.config.js') })],
		build: {
			outDir,
			emptyOutDir: false,
			cssCodeSplit: false,
			rollupOptions: {
				input: path.join(viewer, 'entry-client.js'),
				output: { entryFileNames: 'viewer.js', assetFileNames: 'viewer[extname]' }
			}
		}
	})
}

/**
 * Builds both viewer bundles.
 *
 * @returns {Promise<void>}
 */
export async function buildViewer() {
	await serverBuild()
	await clientBuild()
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	await buildViewer()
}
