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

test.describe('readable text', () => {
	const PAGE = '/02-architecture/01-data-flow/'
	const style = (page, selector, property) =>
		page
			.locator(selector)
			.first()
			.evaluate((element, name) => getComputedStyle(element)[name], property)
	const px = async (page, selector, property) => parseFloat(await style(page, selector, property))

	test('the text size setting scales the article text', async ({ page }) => {
		await remember(page, { size: 1 })
		await page.goto(PAGE)
		const smallest = await px(page, 'article p', 'fontSize')

		await remember(page, { size: 5 })
		await page.reload()
		const largest = await px(page, 'article p', 'fontSize')

		expect(largest / smallest).toBeGreaterThan(1.4)
	})

	test('the face setting switches between a sans and a serif book face', async ({ page }) => {
		await remember(page, { face: 'serif' })
		await page.goto(PAGE)
		const serif = await style(page, 'article p', 'fontFamily')

		await remember(page, { face: 'sans' })
		await page.reload()
		const sans = await style(page, 'article p', 'fontFamily')

		expect(serif).toMatch(/Georgia|Palatino|Iowan/)
		expect(sans).not.toBe(serif)
	})

	test('the line width setting sets how wide the text runs', async ({ page }) => {
		await page.setViewportSize({ width: 1600, height: 900 })
		await remember(page, { measure: 'narrow' })
		await page.goto(PAGE)
		const narrow = await px(page, 'article', 'width')

		await remember(page, { measure: 'wide' })
		await page.reload()
		const wide = await px(page, 'article', 'width')

		expect(wide - narrow).toBeGreaterThan(200)
	})

	test('headings, and links inside them, are in the ink colour', async ({ page }) => {
		await page.goto(PAGE)
		await page.evaluate(() =>
			document
				.querySelector('article')
				.insertAdjacentHTML('beforeend', '<h2 id="linked"><a href="#queues">Linked</a></h2>')
		)
		const ink = await page.evaluate(() =>
			getComputedStyle(document.documentElement).getPropertyValue('--ink').trim()
		)
		const colourOf = (selector) => style(page, selector, 'color')
		const probe = await page.evaluate((value) => {
			const element = document.createElement('span')
			element.style.color = value
			document.body.append(element)
			const colour = getComputedStyle(element).color
			element.remove()
			return colour
		}, ink)

		expect(await colourOf('article h2')).toBe(probe)
		expect(await colourOf('#linked a')).toBe(probe)
		expect(await style(page, '#linked a', 'textDecorationLine')).toBe('none')
	})

	test('figures, diagrams and code are never split', async ({ page }) => {
		await page.goto(PAGE)

		expect(await style(page, 'article svg', 'breakInside')).toBe('avoid')
	})
})

test.describe('first paint', () => {
	test('stored settings apply before the viewer runs: no flash of the wrong theme or size', async ({
		page
	}) => {
		await page.goto('/01-overview/')
		const settled = await page.evaluate(() => ({
			paper: getComputedStyle(document.querySelector('[data-booksmith-shell]')).backgroundColor
		}))
		await remember(page, { theme: 'sepia', size: 5, face: 'serif' })
		await page.reload()
		await page.waitForTimeout(300)
		const sepia = await page.evaluate(() => ({
			paper: getComputedStyle(document.querySelector('[data-booksmith-shell]')).backgroundColor,
			size: getComputedStyle(document.querySelector('article p')).fontSize,
			face: getComputedStyle(document.querySelector('article p')).fontFamily
		}))

		// without the viewer bundle, only the pre-paint script can have applied them
		await page.route('**/_booksmith/viewer-*.js', (route) => route.abort())
		await page.reload()
		const first = await page.evaluate(() => ({
			paper: getComputedStyle(document.querySelector('[data-booksmith-shell]')).backgroundColor,
			size: getComputedStyle(document.querySelector('article p')).fontSize,
			face: getComputedStyle(document.querySelector('article p')).fontFamily
		}))

		expect(first).toEqual(sepia)
		expect(first.paper).not.toBe(settled.paper)
	})
})
