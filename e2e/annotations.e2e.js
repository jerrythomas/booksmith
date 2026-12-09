import { test, expect } from '@playwright/test'
import fs from 'fs'
import path from 'path'
import { E2E_BOOK, E2E_AUTHOR } from './book.js'

const PAGE = '/02-architecture/01-data-flow/'
const RECORDS = path.join(
	E2E_BOOK,
	'.booksmith',
	'annotations',
	'02-architecture',
	'01-data-flow.jsonl'
)

/** Records stored for the data-flow page. */
const records = () =>
	fs.existsSync(RECORDS)
		? fs
				.readFileSync(RECORDS, 'utf8')
				.trim()
				.split('\n')
				.map((line) => JSON.parse(line))
		: []

/** Selects the first occurrence of `text` in the article, as a reader dragging over it would. */
async function select(page, text) {
	await page.locator('article').evaluate((article, wanted) => {
		const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT)
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			const at = node.data.indexOf(wanted)
			if (at < 0) continue
			// a reader can only select what is on screen
			node.parentElement.scrollIntoView({ block: 'center' })
			const range = document.createRange()
			range.setStart(node, at)
			range.setEnd(node, at + wanted.length)
			const selection = getSelection()
			selection.removeAllRanges()
			selection.addRange(range)
			return
		}
		throw new Error(`not found: ${wanted}`)
	}, text)
}

/** The text of every highlighted annotation range on the page. */
const highlighted = (page) =>
	page.evaluate(() =>
		[...(CSS.highlights.get('booksmith-annotations') ?? [])].map((range) => range.toString())
	)

/** Annotates `text` with a comment through the popover. */
async function annotate(page, text, body, kind = 'Comment') {
	await select(page, text)
	await page.getByRole('button', { name: 'Annotate' }).click()
	const form = page.getByRole('form', { name: 'New annotation' })
	await form.getByLabel('Kind').selectOption({ label: kind })
	await form.getByLabel('Note').fill(body)
	await form.getByRole('button', { name: 'Save' }).click()
	await expect(form).toBeHidden()
}

test.beforeEach(() => {
	fs.rmSync(path.join(E2E_BOOK, '.booksmith'), { recursive: true, force: true })
})

test.describe('annotating', () => {
	test('selecting text and saving a comment stores it and highlights the words', async ({
		page
	}) => {
		await page.goto(PAGE)
		await annotate(page, 'retries are unbounded', 'Cap at 5')

		await expect.poll(() => highlighted(page)).toEqual(['retries are unbounded'])
		const [record] = records()
		expect(record.target).toEqual(
			expect.objectContaining({ content: '02-architecture/01-data-flow', heading: 'queues' })
		)
		expect(record.target.quote.exact).toBe('retries are unbounded')
		expect(record).toEqual(
			expect.objectContaining({ body: 'Cap at 5', author: E2E_AUTHOR, kind: 'comment' })
		)
	})

	test('a suggestion carries its replacement text', async ({ page }) => {
		await page.goto(PAGE)
		await select(page, 'retries are unbounded')
		await page.getByRole('button', { name: 'Annotate' }).click()
		const form = page.getByRole('form', { name: 'New annotation' })
		await form.getByLabel('Kind').selectOption({ label: 'Suggestion' })
		await form.getByLabel('Note').fill('Cap it.')
		await form.getByLabel('Replace with').fill('retries are capped at 5')
		await form.getByRole('button', { name: 'Save' }).click()

		await expect.poll(() => records().length).toBe(1)
		expect(records()[0]).toEqual(
			expect.objectContaining({ kind: 'suggestion', replacement: 'retries are capped at 5' })
		)
	})

	test('Escape cancels without saving', async ({ page }) => {
		await page.goto(PAGE)
		await select(page, 'retries are unbounded')
		await page.getByRole('button', { name: 'Annotate' }).click()
		await page.keyboard.press('Escape')

		await expect(page.getByRole('form', { name: 'New annotation' })).toBeHidden()
		expect(records()).toEqual([])
	})
})

test.describe('review panel', () => {
	test('lists annotations, threads replies, and resolves', async ({ page }) => {
		await page.goto(PAGE)
		await annotate(page, 'retries are unbounded', 'Why unbounded?', 'Question')
		await page.getByRole('button', { name: 'Review' }).click()
		const panel = page.getByRole('complementary', { name: 'Annotations' })
		const item = panel.getByRole('article').filter({ hasText: 'Why unbounded?' })

		await expect(item).toContainText('retries are unbounded')
		await expect(item).toContainText(E2E_AUTHOR)

		await item.getByLabel('Reply').fill('Historical reasons.')
		await item.getByRole('button', { name: 'Send reply' }).click()
		await expect(item).toContainText('Historical reasons.')

		await item.getByRole('button', { name: 'Resolve' }).click()
		await expect(item).toContainText('resolved')
		expect(records()).toHaveLength(3)

		await panel.getByLabel('Status').selectOption('open')
		await expect(item).toBeHidden()
		await panel.getByLabel('Status').selectOption('all')
		await expect(item).toBeVisible()
	})

	test('the Review button stays reachable while the panel is open, and Escape closes it', async ({
		page
	}) => {
		await page.goto(PAGE)
		const review = page.getByRole('button', { name: 'Review' })
		const panel = page.getByRole('complementary', { name: 'Annotations' })

		await review.click()
		await expect(panel).toBeVisible()
		await review.click()
		await expect(panel).toBeHidden()

		await review.click()
		await page.keyboard.press('Escape')
		await expect(panel).toBeHidden()
	})

	test('shows annotations whose text is gone as orphaned, with their quote', async ({ page }) => {
		fs.mkdirSync(path.dirname(RECORDS), { recursive: true })
		fs.writeFileSync(
			RECORDS,
			`${JSON.stringify({
				v: 1,
				id: '01JF0000000000000000000000',
				thread: '01JF0000000000000000000000',
				created: '2026-12-07T14:00:00.000Z',
				author: 'Someone',
				kind: 'comment',
				status: 'open',
				target: {
					content: '02-architecture/01-data-flow',
					heading: 'queues',
					quote: { exact: 'a sentence that was deleted', prefix: '', suffix: '' },
					position: { start: 1, end: 28 },
					svg: null
				},
				body: 'This no longer applies?'
			})}\n`
		)
		await page.goto(PAGE)
		await page.getByRole('button', { name: 'Review' }).click()
		const item = page.getByRole('complementary', { name: 'Annotations' }).getByRole('article')

		await expect(item).toContainText('orphaned')
		await expect(item).toContainText('a sentence that was deleted')
		expect(await highlighted(page)).toEqual([])
	})

	test('jumps to an annotation from the panel', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 300 })
		await page.goto(PAGE)
		await annotate(page, 'exactly-once', 'Define it.')
		await page.evaluate(() => window.scrollTo(0, 0))
		await page.getByRole('button', { name: 'Review' }).click()

		await page
			.getByRole('complementary', { name: 'Annotations' })
			.getByRole('button', { name: 'Show in page' })
			.click()
		await expect(page.locator('#settlement')).toBeInViewport()
	})
})

test.describe('annotating diagrams', () => {
	test('an element picked in the lightbox is stored and marked', async ({ page }) => {
		await page.goto(PAGE)
		await page.locator('article svg').click()
		const dialog = page.getByRole('dialog', { name: 'Service flow' })
		await dialog.getByRole('button', { name: 'Annotate' }).click()
		await dialog.locator('[data-lightbox-stage] text', { hasText: 'Ledger Service' }).click()

		const form = page.getByRole('form', { name: 'New annotation' })
		await form.getByLabel('Note').fill('Is this the v2 ledger?')
		await form.getByRole('button', { name: 'Save' }).click()

		await expect.poll(() => records().length).toBe(1)
		expect(records()[0].target.svg).toEqual(
			expect.objectContaining({ label: 'Service flow', text: 'Ledger Service' })
		)
		await page.keyboard.press('Escape')
		await expect(page.locator('article svg text[data-annotated]')).toHaveText('Ledger Service')
	})
})
