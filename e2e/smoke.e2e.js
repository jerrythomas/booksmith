import { test, expect } from '@playwright/test'

/**
 * One reader's journey through the built site: open it, move through the table of contents and
 * the pager, search, and land on the matching section, with no errors along the way.
 */
test('a reader opens the book, navigates, searches and lands on a section', async ({ page }) => {
	const errors = []
	page.on('pageerror', (error) => errors.push(error.message))
	page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))

	// open
	await page.goto('/')
	await expect(page).toHaveTitle('Payments Platform')
	const contents = page.getByRole('navigation', { name: 'Contents' })
	await expect(contents.getByRole('link', { name: 'System Overview' })).toBeVisible()

	// navigate: table of contents, then the pager
	await contents.getByRole('link', { name: 'System Overview' }).click()
	await expect(page).toHaveURL(/\/01-overview\/$/)
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('System Overview')
	await expect(contents.getByRole('link', { name: 'System Overview' })).toHaveAttribute(
		'aria-current',
		'page'
	)

	await page.locator('a[rel="next"]').click()
	await expect(page).toHaveURL(/\/02-architecture\/$/)
	await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Architecture')

	// search, and follow the hit to its section
	await page.getByRole('button', { name: 'Search' }).click()
	const dialog = page.getByRole('dialog', { name: 'Search the book' })
	await dialog.getByRole('combobox').fill('settlement')
	await dialog.getByRole('option').first().click()
	await expect(page).toHaveURL(/\/02-architecture\/01-data-flow\/#settlement$/)
	await expect(page.locator('#settlement')).toBeInViewport()

	// the deep link survives a reload
	await page.reload()
	await expect(page.locator('#settlement')).toBeInViewport()

	expect(errors).toEqual([])
})
