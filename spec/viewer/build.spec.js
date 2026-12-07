import { describe, it, expect } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'

const VIEWER = path.resolve('src', 'assets', 'viewer')

describe('prebuilt viewer', () => {
	it('ships a client bundle and stylesheet', () => {
		expect(fs.statSync(path.join(VIEWER, 'viewer.js')).size).toBeGreaterThan(0)
		expect(fs.statSync(path.join(VIEWER, 'viewer.css')).size).toBeGreaterThan(0)
	})

	it('is a production build, whoever runs it (vitest sets NODE_ENV=test)', () => {
		// development-only Svelte diagnostics are compiled out of production bundles
		expect(fs.readFileSync(path.join(VIEWER, 'viewer.js'), 'utf8')).not.toContain(
			'hydration_html_changed'
		)
	})

	it('server-renders a page shell around the article without needing Svelte installed', async () => {
		const { renderPage } = await import(path.join(VIEWER, 'server.js'))

		const { body } = renderPage({
			title: 'System Overview',
			html: '<h1 id="system-overview">System Overview</h1><p>Settle once.</p>'
		})

		expect(body).toContain('<p>Settle once.</p>')
		expect(body).toContain('System Overview')
	})

	it('renders from a folder with no node_modules (Svelte is bundled in)', async () => {
		const isolated = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-viewer-'))
		try {
			fs.copyFileSync(path.join(VIEWER, 'server.js'), path.join(isolated, 'server.mjs'))
			const { renderPage } = await import(path.join(isolated, 'server.mjs'))

			expect(renderPage({ title: 'T', html: '<p>Isolated</p>' }).body).toContain('<p>Isolated</p>')
		} finally {
			fs.rmSync(isolated, { recursive: true, force: true })
		}
	})
})
