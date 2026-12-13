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

test.describe('the reading panel', () => {
	const panel = (page) => page.getByRole('dialog', { name: 'Reading settings' })
	const option = (page, group, name) =>
		panel(page).getByRole('radiogroup', { name: group }).getByRole('radio', { name })

	test('opens from the header and closes with Escape, returning focus', async ({ page }) => {
		await page.goto('/')
		const button = page.getByRole('button', { name: 'Reading' })

		await button.focus()
		await page.keyboard.press('Enter')
		await expect(panel(page)).toBeVisible()
		await expect(button).toHaveAttribute('aria-expanded', 'true')
		await expect(panel(page).locator(':focus')).toHaveCount(1)

		await page.keyboard.press('Escape')
		await expect(panel(page)).toBeHidden()
		await expect(button).toBeFocused()
	})

	test('shows the settings in effect', async ({ page }) => {
		await remember(page, { theme: 'sepia', size: 4, face: 'serif' })
		await page.goto('/')
		await page.getByRole('button', { name: 'Reading' }).click()

		await expect(option(page, 'Theme', 'Sepia')).toHaveAttribute('aria-checked', 'true')
		await expect(option(page, 'Text size', 'Larger')).toHaveAttribute('aria-checked', 'true')
		await expect(option(page, 'Face', 'Serif')).toHaveAttribute('aria-checked', 'true')
		await expect(option(page, 'Layout', 'Scroll')).toHaveAttribute('aria-checked', 'true')
		await expect(option(page, 'Line width', 'Medium')).toHaveAttribute('aria-checked', 'true')
	})

	test('applies each choice at once and remembers it', async ({ page }) => {
		await page.goto('/')
		await page.getByRole('button', { name: 'Reading' }).click()

		await option(page, 'Theme', 'Sepia').click()
		await option(page, 'Text size', 'Largest').click()
		await option(page, 'Line width', 'Narrow').click()
		await option(page, 'Face', 'Serif').click()
		await option(page, 'Layout', 'One page').click()

		const html = page.locator('html')
		await expect(html).toHaveAttribute('data-skin', 'sepia')
		await expect(html).toHaveAttribute('data-size', '5')
		await expect(html).toHaveAttribute('data-measure', 'narrow')
		await expect(html).toHaveAttribute('data-face', 'serif')
		await expect(html).toHaveAttribute('data-layout', 'page')

		await page.goto('/01-overview/')
		await expect(html).toHaveAttribute('data-skin', 'sepia')
		await expect(html).toHaveAttribute('data-size', '5')
		await expect(html).toHaveAttribute('data-face', 'serif')
		await expect(html).toHaveAttribute('data-layout', 'page')
	})
})
