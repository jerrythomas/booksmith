import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { resolveAnnotations } from '../../src/review/resolve.js'
import { buildPacket, packetJson, readPacket, packetMarkdown } from '../../src/review/packet.js'
import { annotate, setStatus } from './helpers.js'

const FLOW = '02-architecture/01-data-flow'
const OVERVIEW = '01-overview'
const at = (minute) => new Date(Date.UTC(2026, 11, 7, 14, minute))

describe('review packet', () => {
	let folder
	let records

	beforeEach(async () => {
		folder = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-packet-'))
		fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), folder, { recursive: true })
		// 3 open and 2 resolved annotations across 2 pages, plus a reply
		records = {
			cap: await annotate(folder, FLOW, 'retries are unbounded', {
				kind: 'suggestion',
				body: 'Cap at 5 and route to the DLQ.',
				replacement: 'retries are capped at 5',
				author: 'Jerry Thomas',
				now: at(1)
			}),
			exactly: await annotate(folder, FLOW, 'exactly-once', {
				kind: 'question',
				body: 'How?',
				now: at(2)
			}),
			settle: await annotate(folder, OVERVIEW, 'Settle every payment', {
				body: 'Define settle.',
				now: at(3)
			}),
			card: await annotate(folder, OVERVIEW, 'Card issuing', { body: 'Old.', now: at(4) }),
			archive: await annotate(folder, OVERVIEW, 'Old notes', { body: 'Gone.', now: at(5) })
		}
		await annotate(folder, FLOW, 'retries are unbounded', {
			body: 'Agreed, 5 is plenty.',
			author: 'Ada',
			thread: records.cap.id,
			now: at(6)
		})
		setStatus(folder, records.card, 'resolved')
		setStatus(folder, records.archive, 'resolved')
	})

	afterEach(() => fs.rmSync(folder, { recursive: true, force: true }))

	const packet = async (options) => {
		const { book, annotations } = await resolveAnnotations(folder)
		return buildPacket(book, annotations, options)
	}

	it('groups open annotations by page and section, in reading order, with their replies', async () => {
		const result = await packet({ status: 'open' })

		expect(result).toEqual(
			expect.objectContaining({ v: 1, book: 'Payments Platform', status: 'open', count: 3 })
		)
		expect(result.pages.map((page) => [page.content, page.source])).toEqual([
			[OVERVIEW, '01-overview.md'],
			[FLOW, '02-architecture/01-data-flow.md']
		])
		expect(result.pages[1].sections.map((section) => [section.heading, section.title])).toEqual([
			['queues', 'Queues'],
			['settlement', 'Settlement']
		])
		const [cap] = result.pages[1].sections[0].entries
		expect(cap).toEqual({
			id: records.cap.id,
			kind: 'suggestion',
			status: 'open',
			author: 'Jerry Thomas',
			created: '2026-12-07T14:01:00.000Z',
			orphaned: false,
			quote: {
				prefix: 'Today ',
				exact: 'retries are unbounded',
				suffix: ', which can flood the dead-lette'
			},
			svg: null,
			body: 'Cap at 5 and route to the DLQ.',
			replacement: 'retries are capped at 5',
			replies: [
				expect.objectContaining({
					author: 'Ada',
					body: 'Agreed, 5 is plenty.',
					created: '2026-12-07T14:06:00.000Z'
				})
			]
		})
	})

	it('includes every status when not filtered', async () => {
		const result = await packet({})

		expect(result.count).toBe(5)
		expect(result.status).toBeNull()
	})

	it('marks annotations whose text is gone as orphaned, under the section they were on', async () => {
		const file = path.join(folder, '02-architecture', '01-data-flow.md')
		fs.writeFileSync(
			file,
			fs.readFileSync(file, 'utf8').replace(/^Today retries.*$/m, 'Retries are capped.')
		)

		const entry = (await packet({ status: 'open' })).pages[1].sections[0].entries[0]

		expect(entry).toEqual(expect.objectContaining({ id: records.cap.id, orphaned: true }))
		expect(entry.quote.exact).toBe('retries are unbounded')
	})

	it('is lossless as JSON: read back and exported again, it is byte-identical', async () => {
		const json = packetJson(await packet({ status: 'open' }))

		expect(packetJson(readPacket(json))).toBe(json)
		expect(json.endsWith('}\n')).toBe(true)
		expect(() => readPacket('{"v":2}')).toThrow(/review packet/)
	})

	it('reads as Markdown: a section per page, an entry per annotation with its id, quote and suggestion', async () => {
		const markdown = packetMarkdown(await packet({ status: 'open' }))
		const lines = markdown.split('\n')

		expect(lines[0]).toBe('# Review packet — Payments Platform (3 open)')
		expect(lines.filter((line) => line.startsWith('## '))).toEqual([
			'## System Overview (01-overview.md)',
			'## Data Flow (02-architecture/01-data-flow.md)'
		])
		expect(lines.filter((line) => line.startsWith('### '))).toEqual([
			'### Goals (#goals)',
			'### Queues (#queues)',
			'### Settlement (#settlement)'
		])
		const entries = lines.filter((line) => line.startsWith('#### '))
		expect(entries).toHaveLength(3)
		expect(entries[1]).toBe(`#### R-${records.cap.id} suggestion — Jerry Thomas`)
		expect(markdown).toContain('> Today **retries are unbounded**, which can flood the dead-lette')
		expect(markdown).toContain('Suggested: "retries are capped at 5"')
		expect(markdown).toContain('- Ada: Agreed, 5 is plenty.')
		expect(lines.filter((line) => line.startsWith('> '))).toHaveLength(3)
	})
})
