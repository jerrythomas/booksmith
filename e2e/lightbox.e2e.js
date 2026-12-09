import { test, expect } from '@playwright/test'

const PAGE = '/02-architecture/01-data-flow/'

/** Current zoom and pan of the lightbox stage, from its computed transform. */
function view(page) {
	return page.locator('[data-lightbox-stage]').evaluate((stage) => {
		const matrix = new DOMMatrixReadOnly(getComputedStyle(stage).transform)
		return { scale: matrix.a, x: matrix.e, y: matrix.f }
	})
}

test.describe('diagram lightbox', () => {
	test('clicking an inline diagram opens it in a dialog named after it', async ({ page }) => {
		await page.goto(PAGE)
		await page.locator('article svg').click()
		const dialog = page.getByRole('dialog', { name: 'Service flow' })

		await expect(dialog).toBeVisible()
		await expect(dialog.locator('[data-lightbox-stage] svg')).toBeVisible()
		expect(await view(page)).toEqual({ scale: 1, x: 0, y: 0 })
	})

	test('the keyboard opens, zooms, pans, resets and closes it', async ({ page }) => {
		await page.goto(PAGE)
		const diagram = page.locator('article svg')
		await diagram.focus()
		await page.keyboard.press('Enter')
		await expect(page.getByRole('dialog', { name: 'Service flow' })).toBeVisible()

		await page.keyboard.press('+')
		expect((await view(page)).scale).toBeGreaterThan(1)
		await page.keyboard.press('ArrowRight')
		await page.keyboard.press('ArrowDown')
		const moved = await view(page)
		expect(moved.x).toBeLessThan(0)
		expect(moved.y).toBeLessThan(0)

		await page.keyboard.press('0')
		expect(await view(page)).toEqual({ scale: 1, x: 0, y: 0 })
		await page.keyboard.press('-')
		expect((await view(page)).scale).toBeLessThan(1)

		await page.keyboard.press('Escape')
		await expect(page.getByRole('dialog')).toBeHidden()
		await expect(diagram).toBeFocused()
	})

	test('the wheel zooms and dragging pans', async ({ page }) => {
		await page.goto(PAGE)
		await page.locator('article svg').click()
		const stage = page.locator('[data-lightbox-stage]')
		const box = await stage.boundingBox()
		const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }

		await page.mouse.move(centre.x, centre.y)
		await page.mouse.wheel(0, -300)
		await expect.poll(async () => (await view(page)).scale).toBeGreaterThan(1)

		const before = await view(page)
		await page.mouse.down()
		await page.mouse.move(centre.x + 60, centre.y + 40, { steps: 4 })
		await page.mouse.up()
		const after = await view(page)
		expect(after.x - before.x).toBeCloseTo(60, 0)
		expect(after.y - before.y).toBeCloseTo(40, 0)
	})

	test('the zoom buttons and close button work', async ({ page }) => {
		await page.goto(PAGE)
		await page.locator('article svg').click()
		const dialog = page.getByRole('dialog', { name: 'Service flow' })

		await dialog.getByRole('button', { name: 'Zoom in' }).click()
		expect((await view(page)).scale).toBeGreaterThan(1)
		await dialog.getByRole('button', { name: 'Reset zoom' }).click()
		expect((await view(page)).scale).toBe(1)
		await dialog.getByRole('button', { name: 'Close' }).click()
		await expect(dialog).toBeHidden()
	})

	test('SVG images open too', async ({ page }) => {
		await page.goto('/02-architecture/')
		await page.getByRole('img', { name: 'Service flow' }).click()
		const dialog = page.getByRole('dialog', { name: 'Service flow' })

		await expect(dialog).toBeVisible()
		await expect(dialog.locator('[data-lightbox-stage] img')).toHaveAttribute(
			'src',
			'/02-architecture/diagram.svg'
		)
	})
})
