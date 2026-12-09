import { test, expect } from '@playwright/test'

test.describe('reading a page', () => {
	test('a deep link opens at the heading and marks it in the outline', async ({ page }) => {
		await page.goto('/02-architecture/01-data-flow/#settlement')
		const outline = page.getByRole('navigation', { name: 'On this page' })

		await expect(page.locator('#settlement')).toBeInViewport()
		await expect(outline.getByRole('link', { name: 'Settlement' })).toHaveAttribute(
			'aria-current',
			'location'
		)
		await expect(outline.getByRole('link', { name: 'Queues' })).not.toHaveAttribute('aria-current')
	})

	test('following an outline link moves the marker', async ({ page }) => {
		await page.goto('/02-architecture/01-data-flow/')
		const outline = page.getByRole('navigation', { name: 'On this page' })

		await outline.getByRole('link', { name: 'Settlement' }).click()
		await expect(outline.getByRole('link', { name: 'Settlement' })).toHaveAttribute(
			'aria-current',
			'location'
		)

		await outline.getByRole('link', { name: 'Queues' }).click()
		await expect(outline.getByRole('link', { name: 'Queues' })).toHaveAttribute(
			'aria-current',
			'location'
		)
	})

	test('scrolling marks the section being read', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 300 })
		await page.goto('/02-architecture/01-data-flow/')
		const outline = page.getByRole('navigation', { name: 'On this page' })

		await page.locator('#settlement').evaluate((heading) => heading.scrollIntoView())
		await expect(outline.getByRole('link', { name: 'Settlement' })).toHaveAttribute(
			'aria-current',
			'location'
		)

		await page.evaluate(() => window.scrollTo(0, 0))
		await expect(outline.getByRole('link', { name: 'Queues' })).toHaveAttribute(
			'aria-current',
			'location'
		)
	})
})
