import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { runCLI } from '../../src/cli.js'
import { readPacket } from '../../src/review/packet.js'
import { annotate, setStatus } from './helpers.js'

const FLOW = '02-architecture/01-data-flow'
const OVERVIEW = '01-overview'

describe('booksmith review', () => {
	let folder
	let stdout
	let stderr
	let records

	beforeEach(async () => {
		folder = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-review-cli-'))
		fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), folder, { recursive: true })
		records = [
			await annotate(folder, FLOW, 'retries are unbounded', {
				kind: 'suggestion',
				body: 'Cap at 5.'
			}),
			await annotate(folder, FLOW, 'exactly-once', { kind: 'question', body: 'How?' }),
			await annotate(folder, OVERVIEW, 'Settle every payment', { body: 'Define settle.' }),
			await annotate(folder, OVERVIEW, 'Card issuing', { body: 'Old.' })
		]
		setStatus(folder, records[3], 'resolved')
		stdout = vi.spyOn(console, 'log').mockImplementation(() => {})
		stderr = vi.spyOn(console, 'error').mockImplementation(() => {})
		process.exitCode = undefined
	})

	afterEach(() => {
		stdout.mockRestore()
		stderr.mockRestore()
		process.exitCode = undefined
		fs.rmSync(folder, { recursive: true, force: true })
	})

	const printed = () => stdout.mock.calls.map((call) => call.join(' ')).join('\n')
	const review = (...args) => runCLI(['node', 'booksmith', 'review', ...args])

	it('exports open annotations as a JSON packet', async () => {
		expect(await review('export', folder, '--status', 'open', '--format', 'json')).toBe(0)

		const packet = readPacket(`${printed()}\n`)
		expect(packet.count).toBe(3)
		expect(
			packet.pages
				.flatMap((p) => p.sections)
				.flatMap((s) => s.entries)
				.map((e) => e.status)
		).toEqual(['open', 'open', 'open'])
	})

	it('exports Markdown by default, every status, to a file with --output', async () => {
		const output = path.join(folder, 'review.md')

		expect(await review('export', folder, '--output', output)).toBe(0)

		const markdown = fs.readFileSync(output, 'utf8')
		expect(markdown.split('\n')[0]).toBe('# Review packet — Payments Platform (4 annotations)')
		expect(markdown).toContain('(resolved)')
		expect(printed()).toContain(`Wrote the review packet (4 annotations) to ${output}`)
	})

	it('writes the same JSON bytes it prints', async () => {
		const output = path.join(folder, 'review.json')
		await review('export', folder, '--format', 'json', '--output', output)
		stdout.mockClear()
		await review('export', folder, '--format', 'json')

		expect(`${printed()}\n`).toBe(fs.readFileSync(output, 'utf8'))
	})

	it('lists annotations, marking orphans, with totals', async () => {
		const file = path.join(folder, '02-architecture', '01-data-flow.md')
		fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/^Today retries.*$/m, 'Capped.'))

		expect(await review('list', folder)).toBe(0)

		const lines = printed().split('\n')
		const orphan = lines.find((line) => line.includes(records[0].id.slice(-8)))
		expect(orphan).toMatch(/open\s+suggestion\s+orphaned\s+Data Flow › Queues\s+Cap at 5\./)
		expect(lines.at(-1)).toBe('4 annotations: 3 open, 1 resolved, 1 orphaned')
	})

	it('says so when there are no annotations', async () => {
		const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-review-empty-'))
		fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), empty, { recursive: true })
		try {
			expect(await review('list', empty)).toBe(0)
			expect(printed()).toBe('No annotations yet')
		} finally {
			fs.rmSync(empty, { recursive: true, force: true })
		}
	})

	it.each([
		[['export', '--format', 'pdf'], 'Error: Unknown packet format: pdf (use md or json)'],
		[['export', '--status', 'done'], 'Error: Unknown status: done (use open, resolved or wontfix)']
	])('rejects bad options: %j', async (args, message) => {
		const [command, ...rest] = args

		expect(await review(command, folder, ...rest)).toBe(1)
		expect(stderr).toHaveBeenCalledWith(message)
	})
})
