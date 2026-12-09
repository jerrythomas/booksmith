import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { runAiCommand } from '../../src/ai/command.js'
import { runCLI } from '../../src/cli.js'
import { loadDraft } from '../../src/changes/changeset.js'
import { readAnnotations } from '../../src/review/store.js'
import { annotate } from '../review/helpers.js'

const FLOW = '02-architecture/01-data-flow.md'
const reply = (content, stop_reason = 'end_turn') => ({
	content,
	stop_reason,
	usage: { input_tokens: 10, output_tokens: 5 }
})
const toolUse = (id, name, input) => ({ type: 'tool_use', id, name, input })

/** A client factory answering from a script, recording what it was given. */
function scripted(replies) {
	const made = []
	return {
		made,
		createClient(options) {
			made.push(options)
			return { model: options.model, createMessage: () => Promise.resolve(replies.shift()) }
		}
	}
}

describe('booksmith ai', () => {
	let root
	let lines

	beforeEach(() => {
		root = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-ai-'))
		fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), root, { recursive: true })
		lines = []
	})

	afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

	const log = (line) => lines.push(line)
	const capEdit = (resolves) =>
		reply(
			[
				toolUse('t1', 'propose_edit', {
					path: FLOW,
					old_string: 'unbounded',
					new_string: 'capped at 5',
					resolves
				})
			],
			'tool_use'
		)

	it('drafts a changeset, writing nothing, and says how to review it', async () => {
		const client = scripted([
			capEdit(),
			reply([{ type: 'text', text: 'Capped retries at 5.\nDetails follow.' }])
		])

		const { changeset } = await runAiCommand(
			'Cap the retries',
			{ folder: root, env: { MUSE_API_KEY: 'k' } },
			{ ...client, log }
		)

		expect(client.made[0]).toEqual({ apiKey: 'k', model: 'muse-spark-1.3' })
		expect(loadDraft(root, changeset.id)).toEqual(
			expect.objectContaining({ status: 'draft', summary: 'Capped retries at 5.' })
		)
		expect(fs.readFileSync(path.join(root, FLOW), 'utf8')).toContain('retries are unbounded')
		expect(lines).toEqual([
			'  · propose_edit 02-architecture/01-data-flow.md',
			'Capped retries at 5.\nDetails follow.',
			`Drafted ${changeset.id} (1 edit). Review it with: booksmith changes show ${changeset.id}`
		])
	})

	it('saves straight away with --yes, resolving the annotations it addresses', async () => {
		const comment = await annotate(root, '02-architecture/01-data-flow', 'retries are unbounded', {
			body: 'Cap at 5'
		})
		const client = scripted([capEdit([comment.id]), reply([{ type: 'text', text: 'Done.' }])])
		const packet = path.join(root, 'packet.json')
		fs.writeFileSync(
			packet,
			JSON.stringify({ v: 1, book: 'Payments Platform', count: 1, pages: [] })
		)

		const { changeset } = await runAiCommand(
			'Address the review',
			{ folder: root, env: { MUSE_API_KEY: 'k' }, yes: true, reviewPacket: packet },
			{ ...client, log }
		)

		expect(fs.readFileSync(path.join(root, FLOW), 'utf8')).toContain('retries are capped at 5')
		expect(loadDraft(root, changeset.id).status).toBe('saved')
		expect(readAnnotations(root).annotations[0].status).toBe('resolved')
		expect(lines.at(-1)).toBe(`Saved ${changeset.id}: ${FLOW}`)
	})

	it('says so when nothing was proposed, keeping no empty draft', async () => {
		const client = scripted([reply([{ type: 'text', text: 'It already says that.' }])])

		await runAiCommand(
			'Anything?',
			{ folder: root, env: { MUSE_API_KEY: 'k' } },
			{ ...client, log }
		)

		expect(lines.at(-1)).toBe('No changes proposed.')
		expect(fs.existsSync(path.join(root, '.booksmith', 'changesets'))).toBe(false)
	})

	it('uses --model', async () => {
		const client = scripted([reply([{ type: 'text', text: 'ok' }])])

		await runAiCommand(
			'x',
			{ folder: root, env: { MUSE_API_KEY: 'k' }, model: 'muse-wonder-1.0' },
			{ ...client, log }
		)

		expect(client.made[0].model).toBe('muse-wonder-1.0')
	})

	it('fails before any request when there is no key', async () => {
		const stderr = vi.spyOn(console, 'error').mockImplementation(() => {})
		const cwd = process.cwd()
		const saved = process.env.MUSE_API_KEY
		delete process.env.MUSE_API_KEY
		process.chdir(root) // no .env here
		try {
			expect(await runCLI(['node', 'booksmith', 'ai', 'Cap the retries', '--folder', root])).toBe(1)
			expect(stderr).toHaveBeenCalledWith(
				'Error: Set MUSE_API_KEY before running booksmith ai (in the environment or a .env file)'
			)
		} finally {
			process.chdir(cwd)
			if (saved !== undefined) process.env.MUSE_API_KEY = saved
			stderr.mockRestore()
			process.exitCode = undefined
		}
	})
})
