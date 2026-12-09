import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { ulid } from '../../src/review/ulid.js'
import {
	annotationFile,
	createRecord,
	appendRecord,
	readRecords,
	foldRecords,
	readAnnotations
} from '../../src/review/store.js'

const TARGET = {
	content: '02-architecture/01-data-flow',
	heading: 'queues',
	quote: { exact: 'retries are unbounded', prefix: 'Today ', suffix: ', which' },
	position: { start: 6, end: 27 },
	svg: null
}

describe('ulid', () => {
	it('is 26 Crockford base32 characters that sort by time', () => {
		const early = ulid(Date.UTC(2026, 11, 7))
		const late = ulid(Date.UTC(2026, 11, 8))

		expect(early).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/)
		expect(early < late).toBe(true)
		expect(ulid(0)).not.toBe(ulid(0))
	})

	it('keeps creation order within one millisecond', () => {
		const time = Date.UTC(2026, 11, 7)
		const ids = Array.from({ length: 50 }, () => ulid(time))

		expect([...ids].sort()).toEqual(ids)
		expect(new Set(ids).size).toBe(50)
	})
})

describe('annotation store', () => {
	let book

	beforeEach(() => {
		book = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-review-'))
	})

	afterEach(() => fs.rmSync(book, { recursive: true, force: true }))

	it('keeps one JSONL file per page under .booksmith/annotations', () => {
		expect(annotationFile(book, '02-architecture/01-data-flow')).toBe(
			path.join(book, '.booksmith', 'annotations', '02-architecture', '01-data-flow.jsonl')
		)
	})

	it.each(['../escape', '/etc/passwd', 'a/../../b', '', 'a\\b', 'a\0b'])(
		'refuses a content id that could leave the book: %j',
		(id) => {
			expect(() => annotationFile(book, id)).toThrow(/Invalid content id/)
		}
	)

	it('creates schema-1 records with an id, a thread, a time and an open status', () => {
		const record = createRecord({
			target: TARGET,
			kind: 'suggestion',
			body: 'Cap at 5.',
			replacement: 'retries are capped at 5',
			author: 'Jerry Thomas',
			now: new Date('2026-12-07T14:00:00Z')
		})

		expect(record).toEqual({
			v: 1,
			id: expect.stringMatching(/^[0-9A-Z]{26}$/),
			thread: record.id,
			created: '2026-12-07T14:00:00.000Z',
			author: 'Jerry Thomas',
			kind: 'suggestion',
			status: 'open',
			target: TARGET,
			body: 'Cap at 5.',
			replacement: 'retries are capped at 5'
		})
	})

	it('rejects unknown kinds and missing bodies', () => {
		expect(() => createRecord({ target: TARGET, kind: 'rant', body: 'x', author: 'a' })).toThrow(
			/kind/
		)
		expect(() => createRecord({ target: TARGET, kind: 'note', body: ' ', author: 'a' })).toThrow(
			/body/
		)
	})

	it('appends records and reads them back in order', () => {
		const first = appendRecord(
			book,
			createRecord({ target: TARGET, kind: 'note', body: 'One', author: 'a' })
		)
		const second = appendRecord(
			book,
			createRecord({ target: TARGET, kind: 'question', body: 'Two', author: 'b' })
		)
		const file = annotationFile(book, TARGET.content)

		expect(fs.readFileSync(file, 'utf8').trim().split('\n')).toHaveLength(2)
		expect(readRecords(book, TARGET.content).records).toEqual([first, second])
	})

	it('reports unreadable lines instead of dropping them silently', () => {
		appendRecord(book, createRecord({ target: TARGET, kind: 'note', body: 'One', author: 'a' }))
		fs.appendFileSync(annotationFile(book, TARGET.content), '<<<<<<< HEAD\n')

		const { records, warnings } = readRecords(book, TARGET.content)

		expect(records).toHaveLength(1)
		expect(warnings).toEqual([
			'.booksmith/annotations/02-architecture/01-data-flow.jsonl:2 is not a valid annotation record'
		])
	})

	it('reads nothing for a page without annotations', () => {
		expect(readRecords(book, '01-overview')).toEqual({ records: [], warnings: [] })
	})

	describe('folding', () => {
		const root = createRecord({ target: TARGET, kind: 'comment', body: 'Cap it', author: 'a' })
		const reply = createRecord({
			target: TARGET,
			kind: 'comment',
			body: 'Agreed',
			author: 'b',
			thread: root.id
		})
		const ops = [
			{ v: 1, id: root.id, op: 'status', status: 'resolved', author: 'b', created: 'T2' },
			{ v: 1, id: root.id, op: 'edit', body: 'Cap it at 5', author: 'a', created: 'T3' }
		]

		it('applies updates in order, the latest winning, and keeps replies in their thread', () => {
			const annotations = foldRecords([root, reply, ...ops])

			expect(annotations.map((a) => a.id)).toEqual([root.id, reply.id])
			expect(annotations[0]).toEqual(
				expect.objectContaining({
					status: 'resolved',
					body: 'Cap it at 5',
					updated: 'T3',
					history: 3
				})
			)
			expect(annotations[1].thread).toBe(root.id)
		})

		it('ignores updates for records it has not seen, and invalid statuses', () => {
			const annotations = foldRecords([
				root,
				{ v: 1, id: 'MISSING', op: 'status', status: 'resolved' },
				{ v: 1, id: root.id, op: 'status', status: 'deleted' }
			])

			expect(annotations).toHaveLength(1)
			expect(annotations[0].status).toBe('open')
		})
	})

	it("reads every page's annotations in the book", () => {
		appendRecord(book, createRecord({ target: TARGET, kind: 'note', body: 'One', author: 'a' }))
		appendRecord(
			book,
			createRecord({
				target: { ...TARGET, content: '01-overview' },
				kind: 'note',
				body: 'Two',
				author: 'a'
			})
		)

		const { annotations } = readAnnotations(book)

		expect(annotations.map((a) => [a.target.content, a.body]).sort()).toEqual([
			['01-overview', 'Two'],
			['02-architecture/01-data-flow', 'One']
		])
	})
})
