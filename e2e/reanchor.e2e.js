import { test, expect } from '@playwright/test'
import fs from 'fs'
import path from 'path'
import { E2E_BOOK } from './book.js'

const PAGE = '/02-architecture/01-data-flow/'
const SOURCE = path.join(E2E_BOOK, '02-architecture', '01-data-flow.md')
const ORIGINAL = fs.readFileSync(
	path.join('spec', 'fixtures', 'design-docs', '02-architecture', '01-data-flow.md'),
	'utf8'
)

/** The text of every highlighted annotation range on the page. */
const highlighted = (page) =>
	page.evaluate(() =>
		[...(CSS.highlights.get('booksmith-annotations') ?? [])].map((range) => range.toString())
	)

/** Selects `text` in the article and saves a comment on it. */
async function annotate(page, text, body) {
	await page.locator('article').evaluate((article, wanted) => {
		const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT)
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			const at = node.data.indexOf(wanted)
			if (at < 0) continue
			node.parentElement.scrollIntoView({ block: 'center' })
			const range = document.createRange()
			range.setStart(node, at)
			range.setEnd(node, at + wanted.length)
			getSelection().removeAllRanges()
			getSelection().addRange(range)
			return
		}
	}, text)
	await page.getByRole('button', { name: 'Annotate' }).click()
	await page.getByLabel('Note').fill(body)
	await page.getByRole('button', { name: 'Save' }).click()
	await expect.poll(() => highlighted(page)).toEqual([text])
}

/**
 * Puts the page's source back and waits until the preview serves it again, so a rebuild from the
 * restore cannot reload the page in the middle of the next test.
 */
async function restore(request) {
	if (fs.readFileSync(SOURCE, 'utf8') !== ORIGINAL) fs.writeFileSync(SOURCE, ORIGINAL)
	await expect
		.poll(async () =>
			(await (await request.get(PAGE)).text()).includes('which can flood the dead-letter queue.')
		)
		.toBe(true)
}

test.beforeEach(async ({ request }) => {
	fs.rmSync(path.join(E2E_BOOK, '.booksmith'), { recursive: true, force: true })
	await restore(request)
})

test.afterEach(({ request }) => restore(request))

test('an annotation stays on its words after the file is edited elsewhere', async ({ page }) => {
	await page.goto(PAGE)
	await annotate(page, 'retries are unbounded', 'Cap at 5')

	// the live preview rebuilds and reloads the page after the save
	fs.writeFileSync(
		SOURCE,
		ORIGINAL.replace('## Queues', 'A paragraph added above the queues.\n\n## Queues').replace(
			'which can flood',
			'which, left alone, can flood'
		)
	)
	await expect(page.locator('article')).toContainText('A paragraph added above the queues.')

	await expect.poll(() => highlighted(page)).toEqual(['retries are unbounded'])
})

test('an annotation whose words were deleted is shown as orphaned', async ({ page }) => {
	await page.goto(PAGE)
	await annotate(page, 'retries are unbounded', 'Cap at 5')

	fs.writeFileSync(SOURCE, ORIGINAL.replace(/^Today retries.*$/m, 'Retries are capped at five.'))
	await expect(page.locator('article')).toContainText('Retries are capped at five.')

	await expect.poll(() => highlighted(page)).toEqual([])
	await page.getByRole('button', { name: 'Review' }).click()
	const item = page.getByRole('complementary', { name: 'Annotations' }).getByRole('article')
	await expect(item).toContainText('orphaned')
	await expect(item).toContainText('retries are unbounded')
})
