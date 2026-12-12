import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { startPreview, remoteHostWarning } from '../../src/serve/preview.js'

/**
 * Collects server-sent events from the preview's event stream.
 *
 * @param {string} url - Preview base URL
 * @returns {Promise<{ next: () => Promise<Object>, close: () => void }>} - Event reader
 */
async function events(url) {
	const controller = new AbortController()
	const response = await fetch(new URL('/_booksmith/events', url), { signal: controller.signal })
	const reader = response.body.getReader()
	const decoder = new TextDecoder()
	let buffer = ''

	async function next() {
		for (;;) {
			const end = buffer.indexOf('\n\n')
			if (end >= 0) {
				const block = buffer.slice(0, end)
				buffer = buffer.slice(end + 2)
				const data = block.split('\n').find((line) => line.startsWith('data: '))
				if (data) return JSON.parse(data.slice(6))
				continue
			}
			const { value } = await reader.read()
			buffer += decoder.decode(value, { stream: true })
		}
	}
	return { next, close: () => controller.abort() }
}

describe('live preview', () => {
	let folder
	let preview
	let stream

	beforeEach(async () => {
		folder = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-preview-'))
		fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), folder, { recursive: true })
		// polling: native file events are unavailable in some environments (sandboxes, macOS temp folders)
		preview = await startPreview({ folder, port: 0, poll: true })
		stream = await events(preview.url)
	})

	afterEach(async () => {
		stream.close()
		await preview.close()
		fs.rmSync(folder, { recursive: true, force: true })
	})

	const page = async (route) => (await fetch(new URL(route, preview.url))).text()
	// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- test edits files in its own temp copy
	const edit = (file, change) =>
		fs.writeFileSync(
			path.join(folder, file),
			change(fs.readFileSync(path.join(folder, file), 'utf8'))
		)

	it('serves the book with live reload enabled, on the loopback interface', async () => {
		const html = await page('/01-overview/')

		expect(new URL(preview.url).hostname).toBe('127.0.0.1')

		expect(html).toContain('<h2 id="goals">Goals</h2>')
		expect(html).toMatch(/"live":true/)
	})

	it('rebuilds an edited page and tells its readers within a second', async () => {
		const started = Date.now()
		edit('01-overview.md', (text) => `${text}\nA freshly saved paragraph.\n`)

		const event = await stream.next()

		expect(event).toEqual({ type: 'reload', routes: ['/01-overview/'] })
		expect(await page('/01-overview/')).toContain('A freshly saved paragraph.')
		expect(Date.now() - started).toBeLessThan(1000)
	})

	it('rebuilds every page when navigation changes', async () => {
		edit('01-overview.md', (text) => text.replace('# System Overview', '# Platform Overview'))

		const event = await stream.next()

		expect(event).toEqual({ type: 'nav' })
		expect(await page('/02-architecture/')).toContain('Platform Overview')
	})

	it('picks up new pages', async () => {
		fs.writeFileSync(path.join(folder, '03-runbook.md'), '# Runbook\n\nRestart the ledger.\n')

		expect(await stream.next()).toEqual({ type: 'nav' })
		expect(await page('/03-runbook/')).toContain('Restart the ledger.')
	})
})

describe('live preview of a styled book', () => {
	it('reports a book stylesheet it cannot use', async () => {
		const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-preview-styled-'))
		fs.writeFileSync(path.join(folder, 'one.md'), '# One\n')
		fs.writeFileSync(path.join(folder, 'main.css'), 'p { color: red')
		fs.writeFileSync(
			path.join(folder, 'book.json'),
			JSON.stringify({ metadata: { title: 'Styled' }, config: { styles: ['main.css'] } })
		)
		const warnings = []
		const preview = await startPreview({
			folder,
			port: 0,
			poll: true,
			onWarning: (message) => warnings.push(message)
		})
		await preview.close()
		fs.rmSync(folder, { recursive: true, force: true })

		expect(warnings).toEqual([expect.stringMatching(/^skipped main\.css: /)])
	})
})

describe('preview host', () => {
	it('warns when the preview is reachable from other machines', () => {
		expect(remoteHostWarning('127.0.0.1')).toBeNull()
		expect(remoteHostWarning('localhost')).toBeNull()
		expect(remoteHostWarning('::1')).toBeNull()
		expect(remoteHostWarning('0.0.0.0')).toBe(
			'Warning: the preview is reachable from other machines on 0.0.0.0; anyone who can reach it can read the book'
		)
	})
})
