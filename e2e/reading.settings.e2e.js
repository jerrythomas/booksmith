import { test, expect } from '@playwright/test'

/** Stores reading choices before the page loads, as an earlier visit would have. */
const remember = (page, choices) =>
	page.addInitScript(
		(stored) => localStorage.setItem('booksmith-reading', JSON.stringify(stored)),
		choices
	)

/** The page colour, which the shell paints (the body is transparent). */
const paper = (page) =>
	page.evaluate(
		() => getComputedStyle(document.querySelector('[data-booksmith-shell]')).backgroundColor
	)

test.describe('reading themes', () => {
	test('a stored sepia choice is kept once the page comes alive', async ({ page }) => {
		await remember(page, { theme: 'sepia' })
		await page.goto('/')
		await page.waitForFunction(() => document.querySelector('[data-booksmith-shell]'))
		await page.waitForTimeout(300)

		await expect(page.locator('html')).toHaveAttribute('data-skin', 'sepia')
		await expect(page.locator('html')).toHaveAttribute('data-mode', 'light')
		const sepia = await paper(page)

		await remember(page, { theme: 'light' })
		await page.reload()
		await page.waitForTimeout(300)
		await expect(page.locator('html')).toHaveAttribute('data-skin', 'default')
		expect(await paper(page)).not.toBe(sepia)
	})

	test('a stored dark choice is kept once the page comes alive', async ({ page }) => {
		await remember(page, { theme: 'dark' })
		await page.goto('/')
		await page.waitForTimeout(300)

		await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
		await expect(page.locator('html')).toHaveAttribute('data-skin', 'default')
	})
})
