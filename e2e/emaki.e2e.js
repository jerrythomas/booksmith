import { test, expect } from '@playwright/test'
import { STORY_URL } from './book.js'

const track = (page) => page.locator('article.emaki-track')

/**
 * How far a scene is from where stepping puts it, in pixels: centred in the track, or, when it
 * is wider than the track, its start at the track's left edge.
 */
async function offCentre(page, id) {
	return page.evaluate((sceneId) => {
		const scene = document.getElementById(sceneId).getBoundingClientRect()
		const box = document.querySelector('article.emaki-track').getBoundingClientRect()
		if (scene.width > box.width) return Math.abs(scene.left - box.left)
		return Math.abs(scene.left + scene.width / 2 - (box.left + box.width / 2))
	}, id)
}

/** Waits until the scene is in place in the track (within a few pixels) and in the hash. */
async function expectCurrent(page, id) {
	await expect.poll(() => new URL(page.url()).hash).toBe(`#${id}`)
	await expect.poll(() => offCentre(page, id)).toBeLessThan(4)
}

test.describe('emaki story navigation', () => {
	test.beforeEach(async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 720 })
	})

	test('opens on the first scene, with the scenes left to right', async ({ page }) => {
		await page.goto(`${STORY_URL}/`)

		await expect(page).toHaveURL(/#dawn$/)
		const lefts = await page
			.locator('article.emaki-track > .emaki-scene')
			.evaluateAll((scenes) =>
				scenes.map((scene) => [scene.id, scene.getBoundingClientRect().left])
			)
		expect(lefts.map(([id]) => id)).toEqual(['dawn', 'river', 'castle'])
		expect(lefts[0][1]).toBeLessThan(lefts[1][1])
		expect(lefts[1][1]).toBeLessThan(lefts[2][1])
	})

	test('arrow keys and PageUp/PageDown step one scene at a time', async ({ page }) => {
		await page.goto(`${STORY_URL}/`)
		await expect(page).toHaveURL(/#dawn$/)

		await page.keyboard.press('ArrowRight')
		await expectCurrent(page, 'river')
		await page.keyboard.press('PageDown')
		await expectCurrent(page, 'castle')
		await page.keyboard.press('ArrowRight')
		await expectCurrent(page, 'castle')
		await page.keyboard.press('PageUp')
		await expectCurrent(page, 'river')
		await page.keyboard.press('ArrowLeft')
		await expectCurrent(page, 'dawn')
	})

	test('a deep link opens at its scene', async ({ page }) => {
		await page.goto(`${STORY_URL}/#castle`)

		await expectCurrent(page, 'castle')
	})

	test('a vertical wheel scrolls the track sideways', async ({ page }) => {
		await page.goto(`${STORY_URL}/`)
		await expect(page).toHaveURL(/#dawn$/)
		const before = await track(page).evaluate((element) => element.scrollLeft)

		await track(page).hover()
		await page.mouse.wheel(0, 600)

		await expect
			.poll(() => track(page).evaluate((element) => element.scrollLeft))
			.toBeGreaterThan(before + 300)
		await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
	})

	test('the minimap moves to a scene and marks the current one', async ({ page }) => {
		await page.goto(`${STORY_URL}/`)
		const minimap = page.getByRole('navigation', { name: 'Scenes' })

		await expect(minimap.getByRole('link', { name: 'Dawn' })).toHaveAttribute(
			'aria-current',
			'step'
		)
		await minimap.getByRole('link', { name: 'Castle' }).click()

		await expectCurrent(page, 'castle')
		await expect(minimap.getByRole('link', { name: 'Castle' })).toHaveAttribute(
			'aria-current',
			'step'
		)
		await expect(minimap.getByRole('link', { name: 'Dawn' })).not.toHaveAttribute('aria-current')
	})

	test('keys typed into the search box do not move the story', async ({ page }) => {
		await page.goto(`${STORY_URL}/`)
		await expect(page).toHaveURL(/#dawn$/)

		await page.getByRole('button', { name: 'Search' }).click()
		await page.keyboard.type('river')
		await page.keyboard.press('ArrowRight')

		await expect(page).toHaveURL(/#dawn$/)
	})
})
