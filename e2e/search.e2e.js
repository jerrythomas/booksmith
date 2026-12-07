import { test, expect } from '@playwright/test'

test.describe('search', () => {
	test('opens with "/", finds a section by its body text and jumps to it', async ({ page }) => {
		await page.goto('/01-overview/')

		await page.keyboard.press('/')
		const dialog = page.getByRole('dialog', { name: 'Search the book' })
		await expect(dialog).toBeVisible()

		await dialog.getByRole('combobox').fill('dead letter')
		const first = dialog.getByRole('option').first()
		await expect(first).toContainText('Data Flow › Queues')
		await expect(first).toContainText('dead-letter')

		await page.keyboard.press('Enter')
		await expect(page).toHaveURL(/\/02-architecture\/01-data-flow\/#queues$/)
	})

	test('opens with mod+k and moves through results with the arrow keys', async ({ page }) => {
		await page.goto('/')

		await page.keyboard.press('ControlOrMeta+k')
		const dialog = page.getByRole('dialog', { name: 'Search the book' })
		await dialog.getByRole('combobox').fill('flow')
		const options = dialog.getByRole('option')
		await expect(options.first()).toHaveAttribute('aria-selected', 'true')

		await page.keyboard.press('ArrowDown')
		await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true')
		await expect(options.first()).toHaveAttribute('aria-selected', 'false')
	})

	test('finds text inside a diagram', async ({ page }) => {
		await page.goto('/')
		await page.keyboard.press('/')
		await page.getByRole('combobox').fill('ledger')

		await expect(page.getByRole('option').first()).toContainText('Data Flow › Queues')
	})

	test('closes with Escape', async ({ page }) => {
		await page.goto('/')
		await page.getByRole('button', { name: 'Search' }).click()
		const dialog = page.getByRole('dialog', { name: 'Search the book' })
		await expect(dialog).toBeVisible()

		await page.keyboard.press('Escape')
		await expect(dialog).toBeHidden()
	})
})
