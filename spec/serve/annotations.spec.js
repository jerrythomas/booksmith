import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import http from 'http'
import os from 'os'
import path from 'path'
import { startPreview } from '../../src/serve/preview.js'
import { createStaticServer } from '../../src/serve/server.js'
import { annotationsApi, ANNOTATIONS_PATH } from '../../src/serve/annotations.js'
import { annotationFile } from '../../src/review/store.js'

const PAGE = '02-architecture/01-data-flow'
const TARGET = {
	content: PAGE,
	heading: 'queues',
	quote: { exact: 'retries are unbounded', prefix: '\nToday ', suffix: ', which can flood' },
	position: { start: 7, end: 28 },
	svg: null
}

describe('annotation API', () => {
	let folder
	let preview
	let origin

	beforeEach(async () => {
		folder = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-api-'))
		fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), folder, { recursive: true })
		preview = await startPreview({ folder, port: 0, poll: true, author: 'Ada Reviewer' })
		origin = new URL(preview.url).origin
	})

	afterEach(async () => {
		await preview.close()
		fs.rmSync(folder, { recursive: true, force: true })
	})

	const api = (suffix = '', options = {}) =>
		fetch(new URL(`${ANNOTATIONS_PATH}${suffix}`, preview.url), {
			...options,
			headers: { Origin: origin, 'Content-Type': 'application/json', ...options.headers }
		})
	const post = (body, headers) => api('', { method: 'POST', body: JSON.stringify(body), headers })
	const lines = () =>
		fs.existsSync(annotationFile(folder, PAGE))
			? fs.readFileSync(annotationFile(folder, PAGE), 'utf8').trim().split('\n')
			: []

	it("creates an annotation by the preview's author and lists it with its anchor", async () => {
		const created = await post({
			target: TARGET,
			kind: 'comment',
			body: 'Cap at 5',
			author: 'Mallory'
		})

		expect(created.status).toBe(201)
		expect(lines()).toHaveLength(1)

		const listed = await (await api(`?content=${encodeURIComponent(PAGE)}`)).json()
		expect(listed.annotations).toEqual([
			expect.objectContaining({
				author: 'Ada Reviewer',
				body: 'Cap at 5',
				orphaned: false,
				anchor: expect.objectContaining({ heading: 'queues', start: 7, end: 28 })
			})
		])
		expect(await (await api('?content=01-overview')).json()).toEqual({
			annotations: [],
			warnings: []
		})
	})

	it('threads replies and records status changes by appending', async () => {
		const root = await (
			await post({ target: TARGET, kind: 'question', body: 'Why unbounded?' })
		).json()
		const reply = await post({
			target: TARGET,
			kind: 'comment',
			body: 'Historical.',
			thread: root.id
		})
		const resolved = await api(`/${root.id}`, {
			method: 'PATCH',
			body: JSON.stringify({ status: 'resolved' })
		})

		expect(reply.status).toBe(201)
		expect(resolved.status).toBe(200)
		expect(lines()).toHaveLength(3)

		const { annotations } = await (await api()).json()
		expect(annotations.map((a) => [a.body, a.status, a.thread])).toEqual([
			['Why unbounded?', 'resolved', root.id],
			['Historical.', 'open', root.id]
		])
	})

	it.each([
		['an unknown page', { target: { ...TARGET, content: 'missing' }, kind: 'note', body: 'x' }],
		['an unknown kind', { target: TARGET, kind: 'rant', body: 'x' }],
		['an empty body', { target: TARGET, kind: 'note', body: ' ' }],
		[
			'a target without a quote or diagram',
			{ target: { content: PAGE, heading: null }, kind: 'note', body: 'x' }
		],
		['a reply to an unknown thread', { target: TARGET, kind: 'note', body: 'x', thread: '01ABC' }]
	])('refuses %s with 400', async (_name, body) => {
		const response = await post(body)

		expect(response.status).toBe(400)
		expect((await response.json()).error).toBeTruthy()
		expect(lines()).toEqual([])
	})

	it('answers 404 for updates to unknown annotations and 400 for invalid statuses', async () => {
		const root = await (await post({ target: TARGET, kind: 'note', body: 'x' })).json()

		const missing = await api('/01UNKNOWN', {
			method: 'PATCH',
			body: JSON.stringify({ status: 'resolved' })
		})
		const invalid = await api(`/${root.id}`, {
			method: 'PATCH',
			body: JSON.stringify({ status: 'deleted' })
		})

		expect(missing.status).toBe(404)
		expect(invalid.status).toBe(400)
	})

	describe('refuses writes that do not come from the preview itself', () => {
		it('another site (403)', async () => {
			const response = await post(
				{ target: TARGET, kind: 'note', body: 'x' },
				{ Origin: 'https://evil.example' }
			)

			expect(response.status).toBe(403)
			expect(lines()).toEqual([])
		})

		it('a request without an Origin (403)', async () => {
			const response = await fetch(new URL(ANNOTATIONS_PATH, preview.url), {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ target: TARGET, kind: 'note', body: 'x' })
			})

			expect(response.status).toBe(403)
		})

		it('a DNS-rebinding page whose Host is not loopback (403)', async () => {
			const { port } = new URL(preview.url)
			const status = await new Promise((resolve, reject) => {
				const request = http.request(
					{
						host: '127.0.0.1',
						port,
						path: ANNOTATIONS_PATH,
						method: 'POST',
						headers: {
							Host: `evil.example:${port}`,
							Origin: `http://evil.example:${port}`,
							'Content-Type': 'application/json'
						}
					},
					(response) => resolve(response.statusCode)
				)
				request.on('error', reject)
				request.end(JSON.stringify({ target: TARGET, kind: 'note', body: 'x' }))
			})

			expect(status).toBe(403)
			expect(lines()).toEqual([])
		})

		it('a form post, not JSON (415)', async () => {
			const response = await post(
				{ target: TARGET, kind: 'note', body: 'x' },
				{ 'Content-Type': 'text/plain' }
			)

			expect(response.status).toBe(415)
		})

		it('a body over 64 KB (413)', async () => {
			const response = await post({ target: TARGET, kind: 'note', body: 'x'.repeat(70 * 1024) })

			expect(response.status).toBe(413)
			expect(lines()).toEqual([])
		})
	})

	it('answers 500 for an unexpected failure and keeps serving', async () => {
		// a folder where the page's annotation file should be makes reading it fail
		fs.mkdirSync(annotationFile(folder, PAGE), { recursive: true })

		const response = await api()

		expect(response.status).toBe(500)
		expect(await response.json()).toEqual({ error: 'The annotation request failed' })
		expect((await fetch(new URL('/01-overview/', preview.url))).status).toBe(200)
	})

	it('allows only GET, POST and PATCH', async () => {
		expect((await api('', { method: 'DELETE' })).status).toBe(405)
	})
})

describe('annotation API on a preview reachable from other machines', () => {
	it('refuses every write', async () => {
		const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-api-remote-'))
		fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), folder, { recursive: true })
		const handler = annotationsApi({ folder, author: 'a', writable: false })
		const server = await createStaticServer({
			root: folder,
			port: 0,
			routes: { [ANNOTATIONS_PATH]: handler, [`${ANNOTATIONS_PATH}/*`]: handler }
		})
		try {
			const response = await fetch(new URL(ANNOTATIONS_PATH, server.url), {
				method: 'POST',
				headers: { Origin: new URL(server.url).origin, 'Content-Type': 'application/json' },
				body: JSON.stringify({ target: TARGET, kind: 'note', body: 'x' })
			})

			expect(response.status).toBe(403)
			expect(fs.existsSync(annotationFile(folder, PAGE))).toBe(false)
		} finally {
			await server.close()
			fs.rmSync(folder, { recursive: true, force: true })
		}
	})
})
