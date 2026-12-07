import { test, expect } from '@playwright/test'
import fs from 'fs'
import path from 'path'
import { E2E_BOOK } from './book.js'

const PAGE = '/02-architecture/01-data-flow/'
const FLOW = '02-architecture/01-data-flow.md'
const SOURCE = path.join(E2E_BOOK, FLOW)
const ORIGINAL = fs.readFileSync(path.join('spec', 'fixtures', 'design-docs', FLOW), 'utf8')
const MISSING = 'Set MUSE_API_KEY before running booksmith serve'

/** Puts the page back and waits until the preview serves it again. */
async function restore(request) {
	if (fs.readFileSync(SOURCE, 'utf8') !== ORIGINAL) fs.writeFileSync(SOURCE, ORIGINAL)
	await expect
		.poll(async () => (await (await request.get(PAGE)).text()).includes('retries are unbounded'))
		.toBe(true)
}

test.beforeEach(async ({ request }) => {
	fs.rmSync(path.join(E2E_BOOK, '.booksmith'), { recursive: true, force: true })
	await restore(request)
})

test.afterEach(({ request }) => restore(request))

/** Opens the chat panel, acknowledging the data notice. */
async function openChat(page) {
	await page.goto(PAGE)
	await page.getByRole('button', { name: 'Chat' }).click()
	const panel = page.getByRole('complementary', { name: 'Chat' })
	await panel.getByRole('button', { name: 'Continue' }).click()
	return panel
}

/** Sends a message and waits for the turn to finish. */
async function send(panel, text) {
	await panel.getByLabel('Message').fill(text)
	await panel.getByRole('button', { name: 'Send' }).click()
	await expect(panel.getByRole('button', { name: 'Send' })).toBeEnabled()
}

test.describe('chat', () => {
	test('is disabled, saying how to enable it, when the preview has no key', async ({ page }) => {
		await page.route('**/_booksmith/api/chat/status', (route) =>
			route.fulfill({
				json: {
					enabled: false,
					model: 'muse-spark-1.3',
					noticeAcknowledged: false,
					message: MISSING
				}
			})
		)
		await page.goto(PAGE)
		const chat = page.getByRole('button', { name: 'Chat' })

		await expect(chat).toBeDisabled()
		await expect(chat).toHaveAttribute('title', MISSING)
	})

	test('asks before the book is first sent to Meta', async ({ page }) => {
		await page.goto(PAGE)
		await page.getByRole('button', { name: 'Chat' }).click()
		const panel = page.getByRole('complementary', { name: 'Chat' })

		await expect(panel).toContainText(
			"This book's content will be sent to Meta's Model API (Muse)."
		)
		await expect(panel.getByLabel('Message')).toBeHidden()
		await panel.getByRole('button', { name: 'Continue' }).click()
		await expect(panel.getByLabel('Message')).toBeVisible()
		expect(fs.existsSync(path.join(E2E_BOOK, '.booksmith', 'ai-notice'))).toBe(true)
	})

	test('streams the reply and the tools used, then offers the drafted changes', async ({
		page
	}) => {
		const panel = await openChat(page)

		await send(panel, 'Cap the retries')

		await expect(panel).toContainText('Cap the retries')
		await expect(panel).toContainText(`read_page ${FLOW}`)
		await expect(panel).toContainText('Capped retries at 5.')
		await expect(panel.getByRole('button', { name: 'Review 1 change' })).toBeVisible()
		expect(fs.readFileSync(SOURCE, 'utf8')).toBe(ORIGINAL)
	})

	test('scopes the request to the page by default, or the whole book', async ({ page }) => {
		const panel = await openChat(page)

		await expect(panel.getByRole('radio', { name: 'This page' })).toBeChecked()
		await panel.getByRole('radio', { name: 'Whole book' }).check()
		await expect(panel.getByRole('radio', { name: 'Whole book' })).toBeChecked()
	})
})

test.describe('reviewing drafted changes', () => {
	test('shows the change as source and as rendered, and saves it into the book', async ({
		page
	}) => {
		const panel = await openChat(page)
		await send(panel, 'Cap the retries')
		await panel.getByRole('button', { name: 'Review 1 change' }).click()
		const review = page.getByRole('dialog', { name: 'Review changes' })

		await expect(review).toContainText(FLOW)
		await expect(review.getByText('- retries are unbounded')).toBeVisible()
		await expect(review.getByText('+ retries are capped at 5')).toBeVisible()
		await review.getByRole('tab', { name: 'Rendered' }).click()
		await expect(review.locator('[data-rendered-page]')).toContainText('retries are capped at 5')

		await review.getByRole('button', { name: 'Accept' }).click()
		await review.getByRole('button', { name: 'Save' }).click()

		await expect.poll(() => fs.readFileSync(SOURCE, 'utf8')).toContain('retries are capped at 5')
		// the live preview reloads the page with the saved text
		await expect(page.locator('article')).toContainText('retries are capped at 5')
	})

	test('rejecting every edit leaves nothing to save; the draft can be discarded', async ({
		page
	}) => {
		const panel = await openChat(page)
		await send(panel, 'Cap the retries')
		await panel.getByRole('button', { name: 'Review 1 change' }).click()
		const review = page.getByRole('dialog', { name: 'Review changes' })

		await review.getByRole('button', { name: 'Reject' }).click()
		await expect(review.getByRole('button', { name: 'Save' })).toBeDisabled()
		await review.getByRole('button', { name: 'Discard' }).click()

		await expect(review).toBeHidden()
		await expect(panel).toContainText('Changes discarded.')
		expect(fs.readFileSync(SOURCE, 'utf8')).toBe(ORIGINAL)
	})

	test('a review comment becomes a change; saving it resolves the comment', async ({ page }) => {
		// the comment, as a reviewer left it
		const records = path.join(E2E_BOOK, '.booksmith', 'annotations', '02-architecture')
		fs.mkdirSync(records, { recursive: true })
		const id = '01JF0000000000000000000001'
		fs.writeFileSync(
			path.join(records, '01-data-flow.jsonl'),
			`${JSON.stringify({
				v: 1,
				id,
				thread: id,
				created: '2026-12-07T14:00:00.000Z',
				author: 'Reviewer',
				kind: 'suggestion',
				status: 'open',
				target: {
					content: '02-architecture/01-data-flow',
					heading: 'queues',
					quote: {
						exact: 'retries are unbounded',
						prefix: '\nToday ',
						suffix: ', which can flood'
					},
					position: { start: 7, end: 28 },
					svg: null
				},
				body: 'Cap the retries at 5.'
			})}\n`
		)
		const panel = await openChat(page)
		await panel.getByLabel('Attach open review comments').check()
		await send(panel, 'Cap the retries')
		await panel.getByRole('button', { name: 'Review 1 change' }).click()
		const review = page.getByRole('dialog', { name: 'Review changes' })
		await expect(review).toContainText('Resolves 1 review comment')
		await review.getByRole('button', { name: 'Save' }).click()

		await expect(page.locator('article')).toContainText('retries are capped at 5')
		await expect
			.poll(() => fs.readFileSync(path.join(records, '01-data-flow.jsonl'), 'utf8'))
			.toContain('"status":"resolved"')
	})
})
