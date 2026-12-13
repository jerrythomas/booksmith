/**
 * Builds the reader viewer into src/assets/viewer/: server.js (server render, Svelte bundled in),
 * viewer-<hash>.js, chunks/ and viewer.css (browser), theme.js (pre-paint theme) and chart.js (the
 * build-time chart renderer). Run with `bun run build:viewer`; the test suite runs it
 * before every test run and prepublishOnly runs it before publishing.
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { build } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import UnoCSS from 'unocss/vite'
import { themeInitScript } from '@rokkit/unocss/hooks'
import { prepaintScript } from '../src/formats/site/reading.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const viewer = path.join(root, 'viewer')
const outDir = path.join(root, 'src', 'assets', 'viewer')

/**
 * @rokkit/ui's package entry re-exports every component, including a Shiki-based code highlighter,
 * and the package does not declare itself side-effect free, so the bundler would keep all of them
 * (and Shiki's grammar chunks) although the viewer uses a few. Its JS modules and Shiki are treated
 * as side-effect free so unused ones are dropped; CSS imports still count as side effects.
 */
const SIDE_EFFECT_FREE =
	/node_modules[\\/](shiki|@shikijs|@rokkit[\\/]ui[\\/]dist)[\\/][^?]*\.(js|svelte)$/
const treeshake = { moduleSideEffects: (id) => !SIDE_EFFECT_FREE.test(id) }

const shared = { root: viewer, configFile: false, logLevel: 'warn', mode: 'production' }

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
			rollupOptions: {
				treeshake,
				// one self-contained file: the review tools' dynamic import is inlined on the server
				output: { entryFileNames: 'server.js', format: 'es', codeSplitting: false }
			}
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
				treeshake,
				input: path.join(viewer, 'entry-client.js'),
				// the review tools (live preview only) load on demand from chunks/
				output: {
					// named by content hash: chunks import the entry by this name (see site export)
					entryFileNames: 'viewer-[hash].js',
					chunkFileNames: 'chunks/[name]-[hash].js',
					assetFileNames: 'viewer[extname]'
				}
			}
		}
	})
}

/**
 * Chart renderer build: chart.js, one classic script (client-compiled Svelte, @rokkit/chart, d3,
 * its CSS injected) that src/render/charts.js runs inside a jsdom window at build time to draw
 * charts as static SVG. It never reaches a reader's browser.
 */
function chartBuild() {
	return build({
		...shared,
		plugins: [svelte({ compilerOptions: { css: 'injected' }, emitCss: false })],
		resolve: { conditions: ['browser', 'svelte'] },
		build: {
			outDir,
			emptyOutDir: false,
			lib: {
				entry: path.join(viewer, 'chart-entry.js'),
				formats: ['iife'],
				name: 'booksmithChartBundle'
			},
			rollupOptions: { treeshake, output: { entryFileNames: 'chart.js' } }
		}
	})
}

/**
 * Writes theme.js, the pre-paint script: Rokkit's theme script (stored choice, else the system
 * preference) followed by Booksmith's reading settings (src/formats/site/reading.js), which have
 * the last word on mode and skin. A file, not inline: pages load it with a blocking
 * <script src> because the CSP refuses inline scripts.
 */
async function writeThemeScript() {
	const { default: config } = await import(
		pathToFileURL(path.join(viewer, 'rokkit.config.js')).href
	)
	const script = themeInitScript({ storageKey: config.storageKey, defaultStyle: 'rokkit' })
	const body = script.replace(/^<script>/, '').replace(/<\/script>$/, '')
	fs.writeFileSync(path.join(outDir, 'theme.js'), `${body};\n${prepaintScript()}\n`)
}

/**
 * Builds both viewer bundles.
 *
 * @returns {Promise<void>}
 */
export async function buildViewer() {
	// Production bundles whoever runs this: vitest sets NODE_ENV=test, which would make Vite resolve
	// Svelte's development builds.
	const previous = process.env.NODE_ENV
	process.env.NODE_ENV = 'production'
	try {
		fs.rmSync(outDir, { recursive: true, force: true })
		await serverBuild()
		await clientBuild()
		await chartBuild()
		await writeThemeScript()
	} finally {
		process.env.NODE_ENV = previous
	}
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	await buildViewer()
}
