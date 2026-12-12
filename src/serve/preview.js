import fs from 'fs'
import os from 'os'
import path from 'path'
import { watch } from 'chokidar'
import { loadBook } from '../core/io.js'
import { exportSite } from '../formats/site/export.js'
import { siteRoute } from '../render/links.js'
import { createStaticServer } from './server.js'
import { annotationsApi, ANNOTATIONS_PATH } from './annotations.js'
import { chatApi, CHAT_PATH, CHANGESETS_PATH } from './chat.js'
import { DEFAULT_MODEL } from '../ai/client.js'

const DEBOUNCE_MS = 100
const IGNORED_SEGMENT = /^(\..+|node_modules|dist)$/

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1'])

/**
 * A warning when the preview would be reachable from other machines, else null.
 *
 * @param {string} host - Interface the preview binds to
 * @returns {string|null} - Warning text
 */
export function remoteHostWarning(host) {
	if (LOOPBACK.has(host)) return null
	return `Warning: the preview is reachable from other machines on ${host}; anyone who can reach it can read the book`
}

/**
 * Server-sent events channel for reload notices.
 *
 * @returns {{ handler: Function, broadcast: (message: Object) => void, close: () => void }}
 */
function eventChannel() {
	const clients = new Set()
	return {
		handler(request, response) {
			response.writeHead(200, {
				'Content-Type': 'text/event-stream',
				'Cache-Control': 'no-cache',
				Connection: 'keep-alive'
			})
			response.write(': connected\n\n')
			clients.add(response)
			request.on('close', () => clients.delete(response))
		},
		broadcast(message) {
			for (const client of clients) client.write(`data: ${JSON.stringify(message)}\n\n`)
		},
		close() {
			for (const client of clients) client.end()
			clients.clear()
		}
	}
}

/**
 * What a rebuild must do after a batch of file changes.
 *
 * @param {Object} previous - Book before the change
 * @param {Object} next - Book after the change
 * @param {Set<string>} changed - Changed files, relative to the book folder
 * @returns {{ type: 'nav' } | { type: 'reload', pages: Object[] }} - Full rebuild or changed pages
 */
function rebuildPlan(previous, next, changed) {
	const sameFiles =
		previous.contents.map((item) => item.file).join('\n') ===
		next.contents.map((item) => item.file).join('\n')
	const sameNav = JSON.stringify(previous.nav) === JSON.stringify(next.nav)
	const pages = next.contents.filter((item) => changed.has(item.file))
	const assetsOnly = pages.length === 0
	return sameFiles && sameNav && !assetsOnly ? { type: 'reload', pages } : { type: 'nav' }
}

/**
 * Watches a book folder and calls `onBatch` with the set of changed files after a quiet period.
 *
 * @param {string} folder - Book folder
 * @param {boolean} poll - Poll instead of using native file events
 * @param {(files: Set<string>) => void} onBatch - Called with relative paths
 * @returns {Promise<{ close: () => Promise<void> }>} - Ready watcher
 */
async function watchBook(folder, poll, onBatch) {
	const changed = new Set()
	let timer = null
	const watcher = watch(folder, {
		ignoreInitial: true,
		// polling works where native events do not (network drives, containers, sandboxes)
		usePolling: Boolean(poll),
		interval: 50,
		binaryInterval: 100,
		ignored: (file) =>
			path
				.relative(folder, file)
				.split(path.sep)
				.some((part) => IGNORED_SEGMENT.test(part))
	})
	watcher.on('all', (_event, file) => {
		changed.add(path.relative(folder, file).split(path.sep).join('/'))
		clearTimeout(timer)
		timer = setTimeout(() => {
			onBatch(new Set(changed))
			changed.clear()
		}, DEBOUNCE_MS)
	})
	await new Promise((resolve) => watcher.once('ready', resolve))
	return {
		close() {
			clearTimeout(timer)
			return watcher.close()
		}
	}
}

/**
 * Rebuilds the site after changes, one batch at a time, and broadcasts what readers should reload.
 *
 * @param {{ folder: string, dist: string, build: Object, channel: Object, book: Object }} state
 * @returns {{ enqueue: (files: Set<string>) => void, drain: () => Promise<void> }} - Rebuild queue
 */
function rebuilder(state) {
	let queue = Promise.resolve()
	const rebuild = async (files) => {
		try {
			const next = await loadBook(state.folder)
			const plan = rebuildPlan(state.book, next, files)
			state.book = next
			if (plan.type === 'nav') {
				await exportSite(next, state.dist, state.build)
				state.channel.broadcast({ type: 'nav' })
				return
			}
			const pages = new Set(plan.pages.map((page) => page.id))
			await exportSite(next, state.dist, { ...state.build, pages })
			state.channel.broadcast({
				type: 'reload',
				routes: plan.pages.map((page) => siteRoute(page.file))
			})
		} catch (error) {
			state.channel.broadcast({ type: 'error', message: error.message })
		}
	}
	return {
		enqueue(files) {
			queue = queue.then(() => rebuild(files))
		},
		drain: () => queue
	}
}

/** Live-reload events and the annotation API (writable only on a loopback interface). */
function previewRoutes({ channel, folder, author, host, onError, ai, createClient }) {
	const writable = LOOPBACK.has(host)
	const api = annotationsApi({ folder, author, writable, onError })
	const { chat, changesets } = chatApi({ folder, ai, author, writable, createClient, onError })
	return {
		'/_booksmith/events': channel.handler,
		[ANNOTATIONS_PATH]: api,
		[`${ANNOTATIONS_PATH}/*`]: api,
		[CHAT_PATH]: chat,
		[`${CHAT_PATH}/*`]: chat,
		[`${CHANGESETS_PATH}/*`]: changesets
	}
}

/** Builds the site once into a temporary folder. */
async function firstBuild(folder, { mermaid, onWarning }) {
	const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-preview-'))
	const build = { live: true, mermaid, onWarning }
	const book = await loadBook(folder)
	await exportSite(book, dist, build)
	return { dist, build, book }
}

/**
 * Starts a live preview of a book folder: builds the site into a temp folder, serves it, watches
 * the folder, rebuilds after changes and tells open pages to reload.
 *
 * @param {{ folder: string, port?: number, host?: string, mermaid?: Object, poll?: boolean,
 *   author?: string }} options - `poll` watches by polling instead of native file events;
 *   `author` signs annotations made in the preview; `onError` hears about unexpected failures,
 *   `onWarning` about book stylesheets the site cannot use;
 *   `ai` holds the Muse settings (chat is disabled without `apiKey`); `createClient` replaces the
 *   Muse client in tests
 * @returns {Promise<{ url: string, close: () => Promise<void> }>} - Running preview
 */
export async function startPreview({
	folder,
	port,
	host = '127.0.0.1',
	mermaid,
	poll = false,
	author = 'anonymous',
	onError,
	onWarning,
	ai = { apiKey: null, model: DEFAULT_MODEL },
	createClient
}) {
	const { dist, build, book } = await firstBuild(folder, { mermaid, onWarning })
	const channel = eventChannel()
	const routes = previewRoutes({ channel, folder, author, host, onError, ai, createClient })
	const server = await createStaticServer({ root: dist, port, host, routes })
	const queue = rebuilder({ folder, dist, build, channel, book })
	const watcher = await watchBook(folder, poll, queue.enqueue)

	return {
		url: server.url,
		async close() {
			await watcher.close()
			await queue.drain()
			channel.close()
			await server.close()
			fs.rmSync(dist, { recursive: true, force: true })
		}
	}
}
