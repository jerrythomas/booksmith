import { test, expect } from '@playwright/test'

const PAGE = '/02-architecture/01-data-flow/'

/** Relative luminance (0 dark … 1 light) of an element's computed colour property. */
function luminance(locator, property) {
	return locator.evaluate((element, name) => {
		const canvas = document.createElement('canvas').getContext('2d')
		canvas.fillStyle = getComputedStyle(element)[name]
		canvas.fillRect(0, 0, 1, 1)
		const [r, g, b] = canvas.getImageData(0, 0, 1, 1).data
		const channel = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
		return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
	}, property)
}

test.describe('theme', () => {
	test("follows the reader's system preference by default", async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'dark' })
		await page.goto(PAGE)
		await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')

		await page.emulateMedia({ colorScheme: 'light' })
		await page.reload()
		await expect(page.locator('html')).toHaveAttribute('data-mode', 'light')
	})

	test('the reading panel switches the theme and the choice is remembered', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'light' })
		await page.goto(PAGE)
		await page.getByRole('button', { name: 'Reading' }).click()
		const dark = page
			.getByRole('radiogroup', { name: 'Theme' })
			.getByRole('radio', { name: 'Dark' })

		await expect(dark).toHaveAttribute('aria-checked', 'false')
		const shell = page.locator('[data-booksmith-shell]')
		const article = page.locator('article')
		const contrast = async () => {
			const [paper, ink] = [
				await luminance(shell, 'backgroundColor'),
				await luminance(article, 'color')
			]
			return (Math.max(paper, ink) + 0.05) / (Math.min(paper, ink) + 0.05)
		}
		expect(await luminance(shell, 'backgroundColor')).toBeGreaterThan(0.8)
		expect(await contrast()).toBeGreaterThanOrEqual(7)

		await dark.click()
		await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
		await expect(dark).toHaveAttribute('aria-checked', 'true')
		// the page itself turns dark, and the article stays comfortably readable
		expect(await luminance(shell, 'backgroundColor')).toBeLessThan(0.05)
		expect(await contrast()).toBeGreaterThanOrEqual(7)

		await page.goto('/01-overview/')
		await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
		await page.getByRole('button', { name: 'Reading' }).click()
		await expect(
			page.getByRole('radiogroup', { name: 'Theme' }).getByRole('radio', { name: 'Dark' })
		).toHaveAttribute('aria-checked', 'true')
	})

	test('follows a change of system preference while the page is open', async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'light' })
		await page.goto(PAGE)
		await expect(page.locator('html')).toHaveAttribute('data-mode', 'light')

		await page.emulateMedia({ colorScheme: 'dark' })
		await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
	})

	test("prints in the light theme and restores the reader's theme afterwards", async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'dark' })
		await page.goto(PAGE)
		await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
		await page.waitForFunction(() => document.querySelector('[data-booksmith-shell]'))

		await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
		await expect(page.locator('html')).toHaveAttribute('data-mode', 'light')
		await page.evaluate(() => dispatchEvent(new Event('afterprint')))
		await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
	})

	test('the remembered theme applies before the viewer runs, so there is no flash', async ({
		page
	}) => {
		await page.emulateMedia({ colorScheme: 'light' })
		await page.goto(PAGE)
		await page.getByRole('button', { name: 'Reading' }).click()
		await page
			.getByRole('radiogroup', { name: 'Theme' })
			.getByRole('radio', { name: 'Dark' })
			.click()

		// without the viewer bundle, only the pre-paint script can set the theme
		await page.route('**/_booksmith/viewer-*.js', (route) => route.abort())
		await page.goto('/01-overview/')
		await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
	})
})

test.describe('layout', () => {
	test('a 400px-wide screen never scrolls sideways', async ({ page }) => {
		await page.setViewportSize({ width: 400, height: 800 })
		for (const route of ['/', '/01-overview/', PAGE, '/02-architecture/']) {
			await page.goto(route)
			const overflow = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth
			)
			expect(overflow, `horizontal overflow on ${route}`).toBeLessThanOrEqual(0)
		}
	})

	test('printing shows only the article', async ({ page }) => {
		await page.goto(PAGE)
		await page.emulateMedia({ media: 'print' })

		await expect(page.locator('article h1, article h2').first()).toBeVisible()
		await expect(page.getByRole('banner')).toBeHidden()
		await expect(page.getByRole('navigation', { name: 'Contents' })).toBeHidden()
		await expect(page.getByRole('navigation', { name: 'On this page' })).toBeHidden()
		await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toBeHidden()
		await expect(page.locator('a[rel="next"]')).toBeHidden()
	})

	test('the page chrome is styled, not left to browser defaults', async ({ page }) => {
		await page.goto(PAGE)
		const header = page.getByRole('banner')
		const search = header.getByRole('button', { name: 'Search' })

		await expect(header).toHaveCSS('border-bottom-style', 'solid')
		await expect(search).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
		expect(
			await page.locator('body').evaluate((body) => getComputedStyle(body).fontFamily)
		).not.toMatch(/^"?Times/)
	})

	test('lists in the page chrome carry no bullets or numbers', async ({ page }) => {
		await page.goto(PAGE)
		const style = await page
			.getByRole('navigation', { name: 'Breadcrumb' })
			.locator('ol')
			.evaluate((list) => getComputedStyle(list).listStyleType)
		expect(style).toBe('none')
	})
})

test.describe('keyboard', () => {
	test('the first Tab offers a skip link to the article', async ({ page }) => {
		await page.goto(PAGE)
		await page.keyboard.press('Tab')
		const skip = page.getByRole('link', { name: 'Skip to content' })

		await expect(skip).toBeFocused()
		await expect(skip).toBeVisible()
		await page.keyboard.press('Enter')
		await expect(page).toHaveURL(/#content$/)
		await expect(page.locator('#content')).toBeFocused()
	})

	test('arrow keys move through the table of contents', async ({ page }) => {
		await page.goto(PAGE)
		const contents = page.getByRole('navigation', { name: 'Contents' })
		await contents.getByRole('link', { name: 'System Overview' }).focus()

		await page.keyboard.press('ArrowDown')
		await expect(contents.getByRole('link', { name: 'Architecture' })).toBeFocused()
	})
})
