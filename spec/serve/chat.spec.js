import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { startPreview } from '../../src/serve/preview.js'
import { CHAT_PATH, CHANGESETS_PATH } from '../../src/serve/chat.js'
import { readAnnotations } from '../../src/review/store.js'
import { annotate } from '../review/helpers.js'

const FLOW = '02-architecture/01-data-flow.md'
const KEY = 'secret-muse-key-123'
const reply = (content, stop_reason = 'end_turn') => ({
	content,
	stop_reason,
	usage: { input_tokens: 1, output_tokens: 1 }
})
const toolUse = (id, name, input) => ({ type: 'tool_use', id, name, input })

/** A client factory answering from a script, recording each request. */
function scripted(replies) {
	const requests = []
	return {
		requests,
		createClient: () => ({
			createMessage(params) {
				requests.push(structuredClone(params))
				return Promise.resolve(replies.shift() ?? reply([{ type: 'text', text: 'Nothing more.' }]))
			}
		})
	}
}

/** Reads a Server-Sent Events response into its events. */
async function events(response) {
	const text = await response.text()
	return text
		.split('\n\n')
		.filter((block) => block.startsWith('data: '))
		.map((block) => JSON.parse(block.slice(6)))
}

describe('chat and changeset API', () => {
	let folder
	let preview
	let origin
	let client

	const start = async (options) => {
		preview = await startPreview({ folder, port: 0, poll: true, author: 'Ada', ...options })
		origin = new URL(preview.url).origin
	}
	const get = (suffix) => fetch(new URL(suffix, preview.url))
	const post = (suffix, body, headers = {}) =>
		fetch(new URL(suffix, preview.url), {
			method: 'POST',
			headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
			body: JSON.stringify(body)
		})
	const chat = (body) => post(CHAT_PATH, body)

	beforeEach(() => {
		folder = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-chat-'))
		fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), folder, { recursive: true })
	})

	afterEach(async () => {
		await preview?.close()
		fs.rmSync(folder, { recursive: true, force: true })
	})

	describe('without a key', () => {
		beforeEach(async () => {
			client = scripted([])
			await start({
				ai: { apiKey: null, model: 'muse-spark-1.3' },
				createClient: client.createClient
			})
		})

		it('reports chat as disabled, with what to do', async () => {
			expect(await (await get(`${CHAT_PATH}/status`)).json()).toEqual({
				enabled: false,
				model: 'muse-spark-1.3',
				noticeAcknowledged: false,
				message: 'Set MUSE_API_KEY before running booksmith serve'
			})
		})

		it('answers 503 and makes no request', async () => {
			const response = await chat({ text: 'Cap the retries' })

			expect(response.status).toBe(503)
			expect(await response.json()).toEqual({
				error: 'Set MUSE_API_KEY before running booksmith serve'
			})
			expect(client.requests).toEqual([])
		})

		it('keeps reading and annotations working', async () => {
			expect((await get('/01-overview/')).status).toBe(200)
			expect((await get('/_booksmith/api/annotations')).status).toBe(200)
		})
	})

	describe('with a key', () => {
		beforeEach(async () => {
			client = scripted([
				reply([toolUse('t1', 'read_page', { path: FLOW })], 'tool_use'),
				reply(
					[
						toolUse('t2', 'propose_edit', {
							path: FLOW,
							old_string: 'unbounded',
							new_string: 'capped at 5'
						})
					],
					'tool_use'
				),
				reply([{ type: 'text', text: 'Capped retries at 5.' }])
			])
			await start({
				ai: { apiKey: KEY, model: 'muse-spark-1.3', budget: 100000 },
				createClient: client.createClient
			})
		})

		const acknowledge = () => post(`${CHAT_PATH}/notice`, {})

		it('never sends the key to the browser', async () => {
			const status = await (await get(`${CHAT_PATH}/status`)).text()
			const page = await (await get('/02-architecture/01-data-flow/')).text()

			expect(JSON.parse(status)).toEqual(
				expect.objectContaining({ enabled: true, model: 'muse-spark-1.3' })
			)
			expect(status).not.toContain(KEY)
			expect(page).not.toContain(KEY)
		})

		it('asks for the data notice to be acknowledged first, once per book', async () => {
			const before = await chat({ text: 'Cap the retries' })

			expect(before.status).toBe(409)
			expect(await before.json()).toEqual({
				error:
					"This book's content will be sent to Meta's Model API (Muse). Acknowledge to continue.",
				notice: true
			})
			expect(client.requests).toEqual([])

			expect((await acknowledge()).status).toBe(200)
			expect(fs.existsSync(path.join(folder, '.booksmith', 'ai-notice'))).toBe(true)
			expect((await (await get(`${CHAT_PATH}/status`)).json()).noticeAcknowledged).toBe(true)
		})

		it('streams a turn and drafts a changeset, writing no page', async () => {
			await acknowledge()

			const streamed = await events(
				await chat({ text: 'Cap the retries', scope: { type: 'page', path: FLOW } })
			)

			expect(streamed.map((event) => event.type)).toEqual([
				'tool',
				'tool',
				'text',
				'done',
				'changeset'
			])
			const { changeset } = streamed.at(-1)
			expect(changeset).toEqual(
				expect.objectContaining({
					status: 'draft',
					summary: 'Capped retries at 5.',
					edits: [expect.objectContaining({ path: FLOW })]
				})
			)
			expect(client.requests[0].messages[0].content).toMatch(
				/^Scope: the page 02-architecture\/01-data-flow.md\./
			)
			expect(fs.readFileSync(path.join(folder, FLOW), 'utf8')).toContain('retries are unbounded')
		})

		it('continues the same draft and conversation with follow-up messages', async () => {
			await acknowledge()
			const first = (await events(await chat({ text: 'Cap the retries' }))).at(-1).changeset

			const second = (await events(await chat({ text: 'Thanks', changeset: first.id }))).at(
				-1
			).changeset

			expect(second.id).toBe(first.id)
			expect(client.requests.at(-1).messages[0].content).toBe('Cap the retries')
			expect(client.requests.at(-1).messages.at(-1)).toEqual({ role: 'user', content: 'Thanks' })
		})

		it('attaches the open review comments when asked', async () => {
			await annotate(folder, '02-architecture/01-data-flow', 'retries are unbounded', {
				body: 'Cap at 5'
			})
			await acknowledge()

			await events(
				await chat({ text: 'Address the review', scope: { type: 'book', review: true } })
			)

			expect(client.requests[0].messages[0].content).toMatch(
				/Review packet \(JSON\):[\s\S]*Cap at 5/
			)
		})

		it('previews, decides and saves a changeset, resolving annotations', async () => {
			const comment = await annotate(
				folder,
				'02-architecture/01-data-flow',
				'retries are unbounded',
				{ body: 'Cap' }
			)
			await acknowledge()
			const { changeset } = (await events(await chat({ text: 'Cap the retries' }))).at(-1)
			changeset.resolves.push(comment.id)
			fs.writeFileSync(
				path.join(folder, '.booksmith', 'changesets', `${changeset.id}.json`),
				JSON.stringify(changeset)
			)

			const preview = await (await get(`${CHANGESETS_PATH}/${changeset.id}/preview`)).json()
			expect(preview[FLOW].html).toContain('retries are capped at 5')

			const decided = await (
				await post(`${CHANGESETS_PATH}/${changeset.id}/decide`, { edit: 1, accepted: true })
			).json()
			expect(decided.edits[0].accepted).toBe(true)

			const saved = await post(`${CHANGESETS_PATH}/${changeset.id}/save`, {})
			expect(saved.status).toBe(200)
			expect(await saved.json()).toEqual({ written: [FLOW] })
			expect(fs.readFileSync(path.join(folder, FLOW), 'utf8')).toContain('retries are capped at 5')
			expect(readAnnotations(folder).annotations[0]).toEqual(
				expect.objectContaining({ status: 'resolved' })
			)
			expect((await (await get(`${CHANGESETS_PATH}/${changeset.id}`)).json()).status).toBe('saved')
		})

		it('answers 409 when a file changed since the draft', async () => {
			await acknowledge()
			const { changeset } = (await events(await chat({ text: 'Cap the retries' }))).at(-1)
			fs.appendFileSync(path.join(folder, FLOW), '\nEdited by hand.\n')

			const saved = await post(`${CHANGESETS_PATH}/${changeset.id}/save`, {})

			expect(saved.status).toBe(409)
			expect((await saved.json()).error).toMatch(/changed since the draft/)
		})

		it('discards a draft', async () => {
			await acknowledge()
			const { changeset } = (await events(await chat({ text: 'Cap the retries' }))).at(-1)

			expect(
				(await (await post(`${CHANGESETS_PATH}/${changeset.id}/discard`, {})).json()).status
			).toBe('discarded')
			expect((await post(`${CHANGESETS_PATH}/${changeset.id}/save`, {})).status).toBe(409)
		})

		it('answers 404 for unknown changesets and 400 for empty messages', async () => {
			await acknowledge()

			expect((await get(`${CHANGESETS_PATH}/cs_01NOPE00000000000000000000`)).status).toBe(404)
			expect((await get(`${CHANGESETS_PATH}/../../etc/passwd`)).status).toBe(404)
			expect((await chat({ text: '  ' })).status).toBe(400)
		})

		it('refuses chats and saves from other sites, without calling Muse', async () => {
			await acknowledge()
			const evil = { Origin: 'https://evil.example' }

			expect((await post(CHAT_PATH, { text: 'x' }, evil)).status).toBe(403)
			expect((await post(`${CHAT_PATH}/notice`, {}, evil)).status).toBe(403)
			expect(
				(await post(`${CHANGESETS_PATH}/cs_01NOPE00000000000000000000/save`, {}, evil)).status
			).toBe(403)
			expect(client.requests).toEqual([])
		})
	})
})
