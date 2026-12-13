import { test, expect } from '@playwright/test'
import { STORY_URL } from './book.js'

const track = (page) => page.locator('article.emaki-track')

/**
 * How far a scene is from where stepping puts it, in pixels: centred in the track, or, when it
 * is wider than the track, its start at the track's left edge.
 */
function offCentre(page, id) {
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

	test('a deep link opens at its scene, with the page itself not scrolled', async ({ page }) => {
		await page.goto(`${STORY_URL}/#castle`)

		await expectCurrent(page, 'castle')
		await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
	})

	test('a layer keeps the size of its picture', async ({ page }) => {
		await page.goto(`${STORY_URL}/`)
		const box = await page.locator('#dawn .emaki-layer').boundingBox()

		expect(box.width).toBeGreaterThan(20)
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

test.describe('emaki story motion', () => {
	const opacity = (page, selector) =>
		page.locator(selector).evaluate((element) => getComputedStyle(element).opacity)
	const transform = (page) =>
		page.locator('#dawn .emaki-layer').evaluate((element) => getComputedStyle(element).transform)
	const RIVER_REVEAL = '#river [data-reveal]'

	test.beforeEach(async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 720 })
	})

	test('marked art appears as its scene scrolls into view', async ({ page }) => {
		await page.goto(`${STORY_URL}/`)
		await expect(page).toHaveURL(/#dawn$/)

		expect(Number(await opacity(page, RIVER_REVEAL))).toBeLessThan(0.5)
		await page.keyboard.press('ArrowRight')
		await expectCurrent(page, 'river')
		await expect.poll(() => opacity(page, RIVER_REVEAL)).toBe('1')
	})

	test('layers drift at their depth as the track scrolls', async ({ page }) => {
		await page.goto(`${STORY_URL}/`)
		await expect(page).toHaveURL(/#dawn$/)
		const before = await transform(page)

		await track(page).evaluate((element) => element.scrollBy({ left: 400, behavior: 'instant' }))

		await expect.poll(() => transform(page)).not.toBe(before)
	})

	test('with reduced motion, everything is visible and nothing moves', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' })
		await page.goto(`${STORY_URL}/`)
		await expect(page).toHaveURL(/#dawn$/)
		const before = await transform(page)

		expect(await opacity(page, RIVER_REVEAL)).toBe('1')
		const animated = await page
			.locator('[data-reveal], .emaki-layer, .emaki-scene > *')
			.evaluateAll(
				(elements) => elements.filter((element) => element.getAnimations().length).length
			)
		expect(animated).toBe(0)
		await track(page).evaluate((element) => element.scrollBy({ left: 400, behavior: 'instant' }))
		expect(await transform(page)).toBe(before)
	})

	test('without scroll-driven animations, art is revealed as scenes come into view', async ({
		page
	}) => {
		await page.addInitScript(() => {
			const supports = CSS.supports.bind(CSS)
			CSS.supports = (...args) =>
				!String(args.join(':')).includes('animation-timeline') && supports(...args)
		})
		await page.goto(`${STORY_URL}/`)
		await expect(page).toHaveURL(/#dawn$/)

		await expect(track(page)).toHaveClass(/emaki-observe/)
		await expect(page.locator('#sun, [id$="sun"]').first()).toHaveClass(/is-revealed/)
		await expect(page.locator(RIVER_REVEAL)).not.toHaveClass(/is-revealed/)
		await page.keyboard.press('ArrowRight')
		await expect(page.locator(RIVER_REVEAL)).toHaveClass(/is-revealed/)
	})
})

test.describe('emaki story choices', () => {
	test.beforeEach(async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 720 })
		await page.goto(`${STORY_URL}/`)
		await expect(page).toHaveURL(/#dawn$/)
	})

	test('choosing a path moves the track to its scene', async ({ page }) => {
		await page.getByRole('link', { name: 'Cross the bridge' }).click()

		await expectCurrent(page, 'castle')
	})

	test('a choice can be made from the keyboard alone', async ({ page }) => {
		const choice = page.getByRole('link', { name: 'Cross the bridge' })
		await choice.focus()
		await page.keyboard.press('Enter')

		await expectCurrent(page, 'castle')
	})

	test('a [[scene]] link jumps along the scroll', async ({ page }) => {
		await page.locator('#dawn .emaki-choice').getByRole('link', { name: 'river' }).click()

		await expectCurrent(page, 'river')
	})
})
