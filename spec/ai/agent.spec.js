import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import {
	createMuseClient,
	MUSE_BASE_URL,
	DEFAULT_MODEL,
	MissingKeyError
} from '../../src/ai/client.js'
import { runTurn } from '../../src/ai/agent.js'
import { createToolbox } from '../../src/ai/tools.js'
import { createChangeset } from '../../src/changes/changeset.js'

const FLOW = '02-architecture/01-data-flow.md'

/** A Messages API reply. */
const reply = (
	content,
	stop_reason = 'end_turn',
	usage = { input_tokens: 100, output_tokens: 20 }
) => ({
	id: 'msg_1',
	type: 'message',
	role: 'assistant',
	model: DEFAULT_MODEL,
	content,
	stop_reason,
	usage
})
const toolUse = (id, name, input) => ({ type: 'tool_use', id, name, input })

/** A client that answers from a script and records each request. */
function scriptedClient(replies) {
	const requests = []
	return {
		model: DEFAULT_MODEL,
		requests,
		createMessage(params) {
			requests.push(structuredClone(params))
			const next = replies.shift()
			return next ? Promise.resolve(next) : Promise.reject(new Error('no scripted reply left'))
		}
	}
}

describe('Muse client', () => {
	it('calls Meta’s Messages endpoint with the key as a Bearer token and the Muse model', async () => {
		const sent = []
		const fetch = (url, init) => {
			sent.push({
				url: String(url),
				headers: new Headers(init.headers),
				body: JSON.parse(init.body)
			})
			return Promise.resolve(
				new Response(JSON.stringify(reply([{ type: 'text', text: 'Hello' }])), {
					status: 200,
					headers: { 'content-type': 'application/json' }
				})
			)
		}
		const client = createMuseClient({ apiKey: 'test-key', fetch })

		const response = await client.createMessage({
			max_tokens: 64,
			messages: [{ role: 'user', content: 'Hi' }]
		})

		expect(MUSE_BASE_URL).toBe('https://api.meta.ai')
		expect(sent[0].url).toBe('https://api.meta.ai/v1/messages')
		expect(sent[0].headers.get('authorization')).toBe('Bearer test-key')
		expect(sent[0].headers.get('x-api-key')).toBeNull()
		expect(sent[0].body.model).toBe('muse-spark-1.3')
		expect(response.content[0].text).toBe('Hello')
	})

	it('can be pointed at another Messages endpoint', async () => {
		const sent = []
		const fetch = (url) => {
			sent.push(String(url))
			return Promise.resolve(
				new Response(JSON.stringify(reply([{ type: 'text', text: 'ok' }])), {
					status: 200,
					headers: { 'content-type': 'application/json' }
				})
			)
		}

		await createMuseClient({ apiKey: 'k', baseURL: 'http://127.0.0.1:9999', fetch }).createMessage({
			max_tokens: 8,
			messages: [{ role: 'user', content: 'Hi' }]
		})

		expect(sent).toEqual(['http://127.0.0.1:9999/v1/messages'])
	})

	it('uses another model when asked', () => {
		expect(createMuseClient({ apiKey: 'k', model: 'muse-wonder-1.0' }).model).toBe(
			'muse-wonder-1.0'
		)
	})

	it('explains how to enable chat when there is no key', () => {
		expect(() => createMuseClient({ apiKey: '' })).toThrow(MissingKeyError)
		expect(() => createMuseClient({})).toThrow('Set MUSE_API_KEY before running booksmith serve')
	})
})

describe('agent turn', () => {
	let root
	let changeset
	let toolbox

	beforeEach(async () => {
		root = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-agent-'))
		fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), root, { recursive: true })
		changeset = createChangeset()
		toolbox = await createToolbox({ root, changeset })
	})

	afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

	const collect = async (turn) => {
		const events = []
		for await (const event of turn) events.push(event)
		return events
	}

	it('runs tools until the model is done, drafting edits and keeping the conversation', async () => {
		const client = scriptedClient([
			reply([toolUse('t1', 'read_page', { path: FLOW })], 'tool_use'),
			reply(
				[
					{ type: 'text', text: 'Capping retries.' },
					toolUse('t2', 'propose_edit', {
						path: FLOW,
						old_string: 'unbounded',
						new_string: 'capped at 5'
					})
				],
				'tool_use'
			),
			reply([{ type: 'text', text: 'Done: retries are capped at 5.' }])
		])
		const messages = [{ role: 'user', content: 'Cap the retries at 5.' }]

		const events = await collect(runTurn({ client, toolbox, system: 'You edit books.', messages }))

		expect(events.map((event) => event.type)).toEqual(['tool', 'text', 'tool', 'text', 'done'])
		expect(events[0]).toEqual({
			type: 'tool',
			name: 'read_page',
			input: { path: FLOW },
			isError: false
		})
		expect(changeset.edits).toHaveLength(1)
		expect(fs.readFileSync(path.join(root, FLOW), 'utf8')).toContain('retries are unbounded')
		// tool results go back as a user message tied to each tool call
		expect(client.requests[1].messages.at(-1)).toEqual({
			role: 'user',
			content: [
				{
					type: 'tool_result',
					tool_use_id: 't1',
					content: expect.stringContaining('retries are unbounded')
				}
			]
		})
		expect(client.requests[0].tools.map((tool) => tool.name)).toContain('propose_edit')
		expect(client.requests[0].system).toBe('You edit books.')
		expect(messages).toHaveLength(6)
		expect(events.at(-1)).toEqual({ type: 'done', usage: { input_tokens: 300, output_tokens: 60 } })
	})

	it('hands tool failures back to the model as errors', async () => {
		const client = scriptedClient([
			reply(
				[toolUse('t1', 'propose_edit', { path: FLOW, old_string: 'e', new_string: 'x' })],
				'tool_use'
			),
			reply([{ type: 'text', text: 'I will be more specific.' }])
		])

		const events = await collect(
			runTurn({ client, toolbox, system: '', messages: [{ role: 'user', content: 'x' }] })
		)

		expect(events[0]).toEqual(expect.objectContaining({ type: 'tool', isError: true }))
		expect(client.requests[1].messages.at(-1).content[0]).toEqual(
			expect.objectContaining({
				is_error: true,
				content: expect.stringMatching(/occurs \d+ times/)
			})
		)
	})

	it('stops a model that keeps calling tools', async () => {
		const client = scriptedClient(
			Array.from({ length: 10 }, (_, i) => reply([toolUse(`t${i}`, 'list_pages', {})], 'tool_use'))
		)

		const events = await collect(
			runTurn({
				client,
				toolbox,
				system: '',
				messages: [{ role: 'user', content: 'x' }],
				maxSteps: 3
			})
		)

		expect(client.requests).toHaveLength(3)
		expect(events.at(-1)).toEqual(
			expect.objectContaining({
				type: 'stopped',
				reason: 'Stopped after 3 steps; the draft so far is kept.'
			})
		)
	})

	it('stops at the token budget, keeping the draft so far', async () => {
		const big = { input_tokens: 15000, output_tokens: 1000 }
		const client = scriptedClient([
			reply(
				[
					toolUse('t1', 'propose_edit', {
						path: FLOW,
						old_string: 'unbounded',
						new_string: 'capped'
					})
				],
				'tool_use',
				big
			),
			reply([toolUse('t2', 'list_pages', {})], 'tool_use', big),
			reply([{ type: 'text', text: 'never reached' }])
		])

		const events = await collect(
			runTurn({
				client,
				toolbox,
				system: '',
				messages: [{ role: 'user', content: 'x' }],
				budget: 20000
			})
		)

		expect(client.requests).toHaveLength(2)
		expect(events.at(-1)).toEqual({
			type: 'stopped',
			reason: 'Stopped at the 20000-token budget; the draft so far is kept.',
			usage: { input_tokens: 30000, output_tokens: 2000 }
		})
		expect(changeset.edits).toHaveLength(1)
	})

	it('reports a failed request without losing the draft', async () => {
		const client = scriptedClient([
			reply(
				[
					toolUse('t1', 'propose_edit', {
						path: FLOW,
						old_string: 'unbounded',
						new_string: 'capped'
					})
				],
				'tool_use'
			)
		])

		const events = await collect(
			runTurn({ client, toolbox, system: '', messages: [{ role: 'user', content: 'x' }] })
		)

		expect(events.at(-1)).toEqual({ type: 'error', message: 'no scripted reply left' })
		expect(changeset.edits).toHaveLength(1)
	})
})
