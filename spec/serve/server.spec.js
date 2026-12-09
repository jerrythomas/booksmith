import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { loadBook } from '../../src/core/io.js'
import { exportBook } from '../../src/formats/index.js'
import { createStaticServer } from '../../src/serve/server.js'

describe('static file server', () => {
	let dist
	let server

	beforeAll(async () => {
		dist = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-serve-'))
		await exportBook(await loadBook(path.join('spec', 'fixtures', 'design-docs')), dist, {
			format: 'site'
		})
		fs.writeFileSync(path.join(os.tmpdir(), 'booksmith-secret.txt'), 'secret')
		server = await createStaticServer({ root: dist, port: 0 })
	})

	afterAll(async () => {
		await server.close()
		fs.rmSync(dist, { recursive: true, force: true })
	})

	const get = (pathname) => fetch(new URL(pathname, server.url))

	it('listens on the loopback interface by default', () => {
		expect(new URL(server.url).hostname).toBe('127.0.0.1')
	})

	it('serves a folder route from its index.html', async () => {
		const response = await get('/02-architecture/01-data-flow/')

		expect(response.status).toBe(200)
		expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8')
		expect(await response.text()).toContain('<h2 id="queues">Queues</h2>')
	})

	it('serves assets with their media type', async () => {
		const response = await get('/02-architecture/diagram.svg')

		expect(response.status).toBe(200)
		expect(response.headers.get('content-type')).toBe('image/svg+xml')
	})

	it('serves the viewer, its chunks and versioned files', async () => {
		const files = fs.readdirSync(path.join(dist, '_booksmith'), { recursive: true })
		const entry = files.find((file) => /^viewer-[\w-]+\.js$/.test(file))
		const chunk = files.find((file) => file.startsWith(`chunks${path.sep}`))

		for (const file of [entry, chunk.split(path.sep).join('/'), 'viewer.css?v=abc']) {
			const response = await get(`/_booksmith/${file}`)
			expect(response.status, file).toBe(200)
		}
		expect((await get(`/_booksmith/${entry}`)).headers.get('content-type')).toBe(
			'text/javascript; charset=utf-8'
		)
	})

	it.each([
		'/../../etc/passwd',
		'/%2e%2e/%2e%2e/etc/passwd',
		'/..%2f..%2fbooksmith-secret.txt',
		'/missing/',
		'/%zz',
		// a static site has no annotation API (only booksmith serve does)
		'/_booksmith/api/annotations'
	])('answers 404 for %s', async (pathname) => {
		const response = await fetch(`${server.url.replace(/\/$/, '')}${pathname}`)
		expect(response.status).toBe(404)
	})

	it('sends protective headers', async () => {
		const response = await get('/')

		expect(response.headers.get('x-content-type-options')).toBe('nosniff')
		expect(response.headers.get('content-security-policy')).toContain("script-src 'self'")
	})
})
