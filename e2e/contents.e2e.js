import { test, expect } from '@playwright/test'
import { NOVEL_URL } from './book.js'

const DEEP = `${NOVEL_URL}/04-interludes/48-interlude-48/`

const layout = (page, value) =>
	page.addInitScript(
		(choices) => localStorage.setItem('booksmith-reading', JSON.stringify(choices)),
		{ layout: value }
	)

/** Whether an element is fully inside its scrolling contents list and the window. */
const visibleIn = (locator) =>
	locator.evaluate((element) => {
		const box = element.getBoundingClientRect()
		const list = element.closest('nav').getBoundingClientRect()
		return (
			box.top >= Math.max(0, list.top) - 1 && box.bottom <= Math.min(innerHeight, list.bottom) + 1
		)
	})

test.describe('contents in the scroll layout', () => {
	test.beforeEach(async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 800 })
	})

	test('the current page is marked and scrolled into view in a long book', async ({ page }) => {
		await page.goto(DEEP)
		const contents = page.getByRole('navigation', { name: 'Contents' })
		const current = contents.getByRole('link', { name: 'Interlude 48', exact: true })

		await expect(current).toHaveAttribute('aria-current', 'page')
		await expect.poll(() => visibleIn(current)).toBe(true)
		expect(await page.evaluate(() => scrollY)).toBe(0)
	})

	test('the current page stands out by colour and a bar, not only by weight', async ({ page }) => {
		await page.goto(DEEP)
		const contents = page.getByRole('navigation', { name: 'Contents' })
		const style = (name) =>
			contents.getByRole('link', { name, exact: true }).evaluate((link) => {
				const own = getComputedStyle(link)
				const item = getComputedStyle(link.closest('[data-tree-item], li, a'))
				return {
					color: own.color,
					bar: `${own.boxShadow} ${item.boxShadow} ${own.borderLeftWidth}`
				}
			})

		const current = await style('Interlude 48')
		const other = await style('Interlude 47')
		expect(current.color).not.toBe(other.color)
		expect(current.bar).not.toBe(other.bar)
	})

	test('long titles wrap instead of being cut off', async ({ page }) => {
		await page.goto(DEEP)
		const long = page
			.getByRole('navigation', { name: 'Contents' })
			.getByRole('link', { name: /Interlude 7: In Which/ })

		await long.scrollIntoViewIfNeeded()
		const { height, lineHeight, overflow } = await long.evaluate((link) => {
			const style = getComputedStyle(link)
			return {
				height: link.getBoundingClientRect().height,
				lineHeight: parseFloat(style.lineHeight) || 20,
				overflow: link.scrollWidth - link.clientWidth
			}
		})
		expect(height).toBeGreaterThan(lineHeight * 1.8)
		expect(overflow).toBeLessThanOrEqual(1)
	})

	test('there is no Contents button: the list is beside the page', async ({ page }) => {
		await page.goto(DEEP)

		await expect(page.getByRole('button', { name: 'Contents' })).toBeHidden()
		await expect(page.getByRole('navigation', { name: 'Contents' })).toBeVisible()
	})
})

test.describe('contents in the paged layouts', () => {
	test.beforeEach(async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 800 })
		await layout(page, 'spread')
	})

	test('the side columns give their width to the pages', async ({ page }) => {
		await page.goto(`${NOVEL_URL}/02-the-orchard/`)

		await expect(page.locator('.layout-contents')).toBeHidden()
		await expect(page.locator('.layout-outline')).toBeHidden()
		await expect(page.getByTestId('page-indicator')).toHaveText(/^Pages 1–2 of \d+$/)
	})

	test('the Contents button opens the contents and outline, Escape closes it', async ({ page }) => {
		await page.goto(`${NOVEL_URL}/02-the-orchard/`)
		const button = page.getByRole('button', { name: 'Contents' })
		const drawer = page.getByRole('dialog', { name: 'Contents' })

		await button.click()
		await expect(drawer).toBeVisible()
		await expect(drawer.getByRole('navigation', { name: 'Contents' })).toBeVisible()
		await expect(drawer.getByRole('navigation', { name: 'On this page' })).toBeVisible()
		await expect(drawer.getByRole('link', { name: 'The Orchard', exact: true })).toHaveAttribute(
			'aria-current',
			'page'
		)

		await page.keyboard.press('Escape')
		await expect(drawer).toBeHidden()
		await expect(button).toBeFocused()
	})

	test('choosing a section in the drawer closes it and turns to that page', async ({ page }) => {
		await page.goto(`${NOVEL_URL}/02-the-orchard/`)
		await page.getByRole('button', { name: 'Contents' }).click()
		const drawer = page.getByRole('dialog', { name: 'Contents' })

		await drawer
			.getByRole('navigation', { name: 'On this page' })
			.getByRole('link', { name: 'The Ferry' })
			.click()

		await expect(drawer).toBeHidden()
		await expect(page).toHaveURL(`${NOVEL_URL}/02-the-orchard/#the-ferry`)
		await expect
			.poll(async () =>
				Number((await page.getByTestId('page-indicator').textContent()).match(/\d+/)[0])
			)
			.toBeGreaterThan(1)
	})

	test('choosing a chapter in the drawer opens it', async ({ page }) => {
		await page.goto(`${NOVEL_URL}/02-the-orchard/`)
		await page.getByRole('button', { name: 'Contents' }).click()

		await page
			.getByRole('dialog', { name: 'Contents' })
			.getByRole('link', { name: 'The Tower', exact: true })
			.click()

		await expect(page).toHaveURL(`${NOVEL_URL}/03-the-tower/`)
	})
})
