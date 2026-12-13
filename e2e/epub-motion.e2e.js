import { test, expect } from '@playwright/test'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { pathToFileURL } from 'url'
import JSZip from 'jszip'
import { loadBook } from '../src/core/io.js'
import { exportEpub } from '../src/formats/epub/export.js'

// Apple Books renders EPUB pages with WebKit: the motion is checked in WebKit itself
test.use({ browserName: 'webkit' })

let folder

test.beforeAll(async () => {
	const work = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-epub-motion-'))
	const book = await loadBook(path.join('examples', 'data-story'))
	const zip = await JSZip.loadAsync(
		fs.readFileSync(await exportEpub(book, path.join(work, 'story.epub')))
	)
	folder = path.join(work, 'unpacked')
	for (const [name, entry] of Object.entries(zip.files)) {
		if (entry.dir) continue
		// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- our own EPUB, unpacked into a fresh temp folder
		const target = path.join(folder, name)
		fs.mkdirSync(path.dirname(target), { recursive: true })
		fs.writeFileSync(target, await entry.async('nodebuffer'))
	}
})

const scenePage = (name) => pathToFileURL(path.join(folder, name)).href
const animations = (page) => page.evaluate(() => document.getAnimations().length)
const hidden = (page) =>
	page.evaluate(
		() =>
			[...document.querySelectorAll('[data-reveal], .emaki-layer')].filter(
				(element) => Number(getComputedStyle(element).opacity) < 0.99
			).length
	)

test.describe('emaki motion in the EPUB, as WebKit shows it', () => {
	test('a chart scene builds up when its page opens, then rests fully shown', async ({
		page,
		browserName
	}) => {
		expect(browserName).toBe('webkit')
		await page.goto(scenePage('README--ships.xhtml'))

		expect(await animations(page)).toBeGreaterThan(10)
		await expect.poll(() => hidden(page), { timeout: 5000 }).toBe(0)
	})

	test('a layer and its chart move in too', async ({ page }) => {
		await page.goto(scenePage('README--cargo.xhtml'))

		expect(await animations(page)).toBeGreaterThan(10)
	})

	test('with reduced motion nothing animates and everything is shown at once', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' })
		await page.goto(scenePage('README--ships.xhtml'))

		expect(await animations(page)).toBe(0)
		expect(await hidden(page)).toBe(0)
	})

	test('the pages carry no script', async ({ page }) => {
		await page.goto(scenePage('README.xhtml'))

		expect(await page.locator('script').count()).toBe(0)
	})
})
