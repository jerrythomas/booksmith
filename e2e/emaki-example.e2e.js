import { test, expect } from '@playwright/test'
import { EXAMPLE_URL } from './book.js'

/** The scenes of examples/emaki-story, in order along the scroll. */
const SCENES = [
	'dawn',
	'village',
	'bridge',
	'river',
	'forest',
	'rain',
	'teahouse',
	'mountain',
	'shrine',
	'night'
]

const hash = (page) => new URL(page.url()).hash

test.describe('the sample emaki story', () => {
	test.beforeEach(async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 720 })
	})

	test('every scene is reachable with the keyboard alone, there and back', async ({ page }) => {
		await page.goto(`${EXAMPLE_URL}/`)
		await expect.poll(() => hash(page)).toBe('#dawn')

		for (const scene of SCENES.slice(1)) {
			await page.keyboard.press('ArrowRight')
			await expect.poll(() => hash(page)).toBe(`#${scene}`)
			await expect(page.locator(`#${scene}`)).toBeInViewport({ ratio: 0.4 })
		}
		for (const scene of SCENES.slice(0, -1).reverse()) {
			await page.keyboard.press('PageUp')
			await expect.poll(() => hash(page)).toBe(`#${scene}`)
		}
	})

	test('the choice at the bridge can be taken by Tab and Enter', async ({ page }) => {
		await page.goto(`${EXAMPLE_URL}/#bridge`)
		const river = page.getByRole('link', { name: 'Follow the river' })

		for (
			let tabs = 0;
			tabs < 40 && !(await river.evaluate((link) => link === document.activeElement));
			tabs++
		)
			await page.keyboard.press('Tab')
		await page.keyboard.press('Enter')

		await expect.poll(() => hash(page)).toBe('#river')
	})

	test('with reduced motion, every scene is fully visible as it is reached', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' })
		await page.goto(`${EXAMPLE_URL}/`)

		const hidden = await page
			.locator('[data-reveal]')
			.evaluateAll(
				(elements) => elements.filter((element) => getComputedStyle(element).opacity !== '1').length
			)
		expect(hidden).toBe(0)
		const animated = await page.evaluate(() => document.getAnimations().length)
		expect(animated).toBe(0)
	})

	test('loads with no console errors', async ({ page }) => {
		const errors = []
		page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
		page.on('pageerror', (error) => errors.push(error.message))
		await page.goto(`${EXAMPLE_URL}/`)
		await expect.poll(() => hash(page)).toBe('#dawn')
		await page.keyboard.press('ArrowRight')
		await expect.poll(() => hash(page)).toBe('#village')

		expect(errors).toEqual([])
	})
})
