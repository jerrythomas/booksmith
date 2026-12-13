import { test, expect } from '@playwright/test'
import { NOVEL_URL } from './book.js'

const CHAPTER = `${NOVEL_URL}/01-the-harbour/`

/** Chooses a layout before the page loads, as an earlier visit would have. */
const layout = (page, value, extra = {}) =>
	page.addInitScript(
		(choices) => localStorage.setItem('booksmith-reading', JSON.stringify(choices)),
		{ layout: value, ...extra }
	)

const indicator = (page) => page.getByTestId('page-indicator')
/** Page numbers from the indicator: "Page 3 of 9" → [3, 3, 9]; "Pages 5–6 of 9" → [5, 6, 9]. */
async function pages(page) {
	const text = (await indicator(page).textContent()).trim()
	const numbers = text.match(/\d+/g).map(Number)
	return numbers.length === 2 ? [numbers[0], numbers[0], numbers[1]] : numbers
}

/**
 * How many columns of text are at least partly inside the page viewport. A paragraph that breaks
 * across columns has one rectangle per column (getClientRects), so each fragment counts on its own.
 */
const visibleColumns = (page) =>
	page.evaluate(() => {
		const viewport = document.querySelector('.pages-viewport').getBoundingClientRect()
		const lefts = new Set()
		for (const p of document.querySelectorAll('article p'))
			for (const box of p.getClientRects())
				if (box.right > viewport.left + 4 && box.left < viewport.right - 4)
					lefts.add(Math.round(box.left))
		return lefts.size
	})

test.describe('one-page layout', () => {
	test.beforeEach(async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 })
		await layout(page, 'page')
	})

	test('lays the chapter out as pages, one at a time', async ({ page }) => {
		await page.goto(CHAPTER)

		const [first, , count] = await pages(page)
		expect(first).toBe(1)
		expect(count).toBeGreaterThan(2)
		expect(await visibleColumns(page)).toBe(1)
		await expect(page.locator('main')).toHaveCSS('overflow-y', /visible|clip|hidden/)
		expect(
			await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
		).toBeLessThanOrEqual(1)
	})

	test('turns pages with the keys, the buttons and the page edges', async ({ page }) => {
		await page.goto(CHAPTER)
		const at = async () => (await pages(page))[0]

		await page.keyboard.press('ArrowRight')
		await expect.poll(at).toBe(2)
		await page.keyboard.press('PageDown')
		await expect.poll(at).toBe(3)
		await page.keyboard.press('PageUp')
		await expect.poll(at).toBe(2)
		await page.keyboard.press('ArrowLeft')
		await expect.poll(at).toBe(1)
		await page.keyboard.press(' ')
		await expect.poll(at).toBe(2)
		await page.keyboard.press('Shift+ ')
		await expect.poll(at).toBe(1)

		await page.getByRole('button', { name: 'Next page' }).click()
		await expect.poll(at).toBe(2)
		await page.getByRole('button', { name: 'Previous page' }).click()
		await expect.poll(at).toBe(1)

		const box = await page.locator('.pages-viewport').boundingBox()
		await page.mouse.click(box.x + box.width - 10, box.y + box.height / 2)
		await expect.poll(at).toBe(2)
		await page.mouse.click(box.x + 10, box.y + box.height / 2)
		await expect.poll(at).toBe(1)
	})

	test('shows the page it says it shows', async ({ page }) => {
		await page.goto(CHAPTER)
		await page.keyboard.press('ArrowRight')
		await expect.poll(async () => (await pages(page))[0]).toBe(2)

		// the turn glides; once it settles, the first page is out of view
		const firstParagraphVisible = () =>
			page.evaluate(() => {
				const viewport = document.querySelector('.pages-viewport').getBoundingClientRect()
				const box = document.querySelector('article p').getBoundingClientRect()
				return box.right > viewport.left && box.left < viewport.right
			})
		await expect.poll(firstParagraphVisible).toBe(false)
		await expect.poll(() => visibleColumns(page)).toBe(1)
	})

	test('past the last page opens the next chapter; before the first, the previous one', async ({
		page
	}) => {
		await page.goto(CHAPTER)
		const [, , count] = await pages(page)
		for (let turn = 1; turn < count; turn++) await page.keyboard.press('ArrowRight')
		await expect.poll(async () => (await pages(page))[0]).toBe(count)

		await page.keyboard.press('ArrowRight')
		await expect(page).toHaveURL(`${NOVEL_URL}/02-the-orchard/`)
		await expect.poll(async () => (await pages(page))[0]).toBe(1)

		await page.keyboard.press('ArrowLeft')
		await expect(page).toHaveURL(`${NOVEL_URL}/01-the-harbour/`)
	})

	test('keeps the reading place when the window is resized', async ({ page }) => {
		await page.goto(CHAPTER)
		const [, , count] = await pages(page)
		const middle = Math.ceil(count / 2)
		for (let turn = 1; turn < middle; turn++) await page.keyboard.press('ArrowRight')
		await expect.poll(async () => (await pages(page))[0]).toBe(middle)

		await page.setViewportSize({ width: 1000, height: 700 })

		await expect.poll(async () => (await pages(page))[2]).toBeGreaterThan(count)
		const [now, , newCount] = await pages(page)
		expect(Math.abs(now / newCount - middle / count)).toBeLessThan(0.25)
		await expect.poll(() => visibleColumns(page)).toBe(1)
	})

	test('with reduced motion, a page turns at once', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' })
		await page.goto(CHAPTER)

		const offset = await page.evaluate(() => {
			const viewport = document.querySelector('.pages-viewport')
			dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
			return viewport.scrollLeft
		})
		expect(offset).toBeGreaterThan(100)
	})
})

test.describe('two-page layout', () => {
	test('shows an open-book spread on a wide screen', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 })
		await layout(page, 'spread')
		await page.goto(`${NOVEL_URL}/02-the-orchard/`)

		expect(await pages(page)).toEqual([1, 2, expect.any(Number)])
		expect(await visibleColumns(page)).toBe(2)
		await page.keyboard.press('ArrowRight')
		await page.keyboard.press('ArrowRight')
		await expect.poll(async () => (await pages(page)).slice(0, 2)).toEqual([5, 6])
		await expect(indicator(page)).toHaveText(/Pages 5–6 of \d+/)
	})

	test('every page of a spread is reachable with the keyboard alone', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 })
		await layout(page, 'spread')
		await page.goto(`${NOVEL_URL}/02-the-orchard/`)
		const [, , count] = await pages(page)
		const seen = new Set()

		for (let turn = 0; turn < count; turn++) {
			const [first, last] = await pages(page)
			for (let number = first; number <= last; number++) seen.add(number)
			if (last === count) break
			await page.keyboard.press('ArrowRight')
			await expect.poll(async () => (await pages(page))[0]).toBe(last + 1)
		}
		expect(seen.size).toBe(count)
	})

	test('falls back to one page where two do not fit', async ({ page }) => {
		await page.setViewportSize({ width: 820, height: 900 })
		await layout(page, 'spread')
		await page.goto(CHAPTER)

		await expect(indicator(page)).toHaveText(/^Page 1 of \d+$/)
		expect(await visibleColumns(page)).toBe(1)
	})
})

test.describe('scroll layout', () => {
	test('has no pages: the chapter scrolls as before', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 })
		await layout(page, 'scroll')
		await page.goto(CHAPTER)

		await expect(indicator(page)).toBeHidden()
		expect(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight * 2)).toBe(
			true
		)
	})

	test('switching layout in the panel pages the chapter without a reload', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 })
		await page.goto(CHAPTER)
		await page.getByRole('button', { name: 'Reading' }).click()
		await page
			.getByRole('radiogroup', { name: 'Layout' })
			.getByRole('radio', { name: 'One page' })
			.click()

		await expect(indicator(page)).toHaveText(/^Page 1 of \d+$/)
		await page
			.getByRole('radiogroup', { name: 'Layout' })
			.getByRole('radio', { name: 'Scroll' })
			.click()
		await expect(indicator(page)).toBeHidden()
	})
})

test.describe('links in paged layouts', () => {
	const ORCHARD = `${NOVEL_URL}/02-the-orchard/`
	/** Whether an element has a fragment inside the page viewport. */
	const inView = (page, selector) =>
		page.evaluate((target) => {
			const viewport = document.querySelector('.pages-viewport').getBoundingClientRect()
			const box = document.querySelector(target).getBoundingClientRect()
			return box.left >= viewport.left - 1 && box.right <= viewport.right + 1
		}, selector)

	test.beforeEach(async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 })
		await layout(page, 'page')
	})

	test('a deep link opens on the page holding its heading', async ({ page }) => {
		await page.goto(`${ORCHARD}#the-ferry`)

		await expect.poll(async () => (await pages(page))[0]).toBeGreaterThan(1)
		await expect.poll(() => inView(page, '#the-ferry')).toBe(true)
	})

	/** The page outline, which the paged layouts show in the contents drawer. */
	async function openOutline(page) {
		await page.getByRole('button', { name: 'Contents' }).click()
		return page
			.getByRole('dialog', { name: 'Contents' })
			.getByRole('navigation', { name: 'On this page' })
	}

	test('an outline link turns to its section, and Back returns', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 800 })
		await page.goto(ORCHARD)
		const outline = await openOutline(page)

		await outline.getByRole('link', { name: 'Evening' }).click()
		await expect.poll(() => inView(page, '#evening')).toBe(true)
		await expect(page).toHaveURL(`${ORCHARD}#evening`)

		await page.goBack()
		await expect.poll(async () => (await pages(page))[0]).toBe(1)
	})

	test('a search result opens on the page holding the section', async ({ page }) => {
		await page.goto(`${NOVEL_URL}/`)
		await page.getByRole('button', { name: 'Search' }).click()
		await page.keyboard.type('The Ferry')
		await page.getByRole('option').filter({ hasText: 'The Ferry' }).first().click()

		await expect(page).toHaveURL(`${ORCHARD}#the-ferry`)
		await expect.poll(() => inView(page, '#the-ferry')).toBe(true)
	})

	test('the outline marks the section on the page being read', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 800 })
		await page.goto(ORCHARD)
		const [, , count] = await pages(page)

		for (let turn = 1; turn < count; turn++) await page.keyboard.press('ArrowRight')
		await expect.poll(async () => (await pages(page))[1]).toBe(count)
		let outline = await openOutline(page)
		await expect(outline.getByRole('link', { name: 'The Ferry' })).toHaveAttribute(
			'aria-current',
			'location'
		)
		await page.keyboard.press('Escape')

		for (let turn = 1; turn < count; turn++) await page.keyboard.press('ArrowLeft')
		await expect.poll(async () => (await pages(page))[0]).toBe(1)
		outline = await openOutline(page)
		await expect(outline.getByRole('link', { name: 'Morning' })).toHaveAttribute(
			'aria-current',
			'location'
		)
	})
})
