import { test, expect } from '@playwright/test'
import { NOVEL_URL } from './book.js'

const CHART_PAGE = `${NOVEL_URL}/05-figures/`

const theme = (page, value) =>
	page.addInitScript(
		(choice) => localStorage.setItem('booksmith-reading', JSON.stringify({ theme: choice })),
		value
	)

/** The colours that matter: the article's text, a tick label's fill, and a bar's fill. */
const colours = (page) =>
	page.evaluate(() => {
		const article = getComputedStyle(document.querySelector('article')).color
		const label = getComputedStyle(document.querySelector('#fig-ships svg text')).fill
		const bar = getComputedStyle(document.querySelector('#fig-ships svg rect[height]')).fill
		return { article, label, bar }
	})

test.describe('charts on the reading site', () => {
	for (const choice of ['light', 'sepia', 'dark']) {
		test(`draw axes and labels in the text colour in ${choice}`, async ({ page }) => {
			await theme(page, choice)
			await page.goto(CHART_PAGE)

			const { article, label, bar } = await colours(page)
			expect(label).toBe(article)
			expect(bar).not.toBe(article)
		})
	}

	test('show the figure number in the caption and in references', async ({ page }) => {
		await page.goto(CHART_PAGE)

		await expect(page.locator('#fig-ships figcaption')).toHaveText(
			/^Figure \d+\.1 Ships per month$/
		)
		await expect(page.locator('article p a[href="#fig-ships"]')).toHaveText(/^Figure \d+\.1$/)
	})
})
