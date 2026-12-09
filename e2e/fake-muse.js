/**
 * A stand-in for Meta's Messages endpoint, for the browser tests: POST /v1/messages answers from a
 * short script, so the real SDK, chat API and panel run end to end without the network.
 *
 * "Cap the retries" (in any message) → read_page on the data-flow page, then propose_edit capping
 * retries at 5 (resolving any review annotation ids attached to the request), then a reply.
 * Anything else → a reply saying so.
 */
import http from 'http'

export const FAKE_KEY = 'e2e-fake-muse-key'
const FLOW = '02-architecture/01-data-flow.md'
const ANNOTATION_ID = /"id":\s*"([0-9A-Z]{26})"/g

const reply = (content, stop_reason = 'end_turn') => ({
	id: `msg_${Date.now()}`,
	type: 'message',
	role: 'assistant',
	model: 'muse-spark-1.3',
	content,
	stop_reason,
	stop_sequence: null,
	usage: { input_tokens: 120, output_tokens: 30 }
})
const toolUse = (id, name, input) => ({ type: 'tool_use', id, name, input })

/** The request that started this turn, and how many replies the model has given since. */
function turnState(messages) {
	const start = messages.findLastIndex((m) => m.role === 'user' && typeof m.content === 'string')
	return {
		request: messages[start]?.content ?? '',
		step: messages.slice(start).filter((m) => m.role === 'assistant').length
	}
}

/** The scripted answer for a conversation. */
export function answer(messages) {
	const { request, step } = turnState(messages)
	if (!/cap the retries/i.test(request))
		return reply([{ type: 'text', text: 'In this test I can only cap the retries.' }])
	const resolves = [...request.matchAll(ANNOTATION_ID)].map((match) => match[1])
	const script = [
		() =>
			reply(
				[{ type: 'text', text: 'Reading the page.' }, toolUse('t1', 'read_page', { path: FLOW })],
				'tool_use'
			),
		() =>
			reply(
				[
					toolUse('t2', 'propose_edit', {
						path: FLOW,
						old_string: 'retries are unbounded',
						new_string: 'retries are capped at 5',
						resolves
					})
				],
				'tool_use'
			),
		() => reply([{ type: 'text', text: 'Capped retries at 5.' }])
	]
	return (script[step] ?? script.at(-1))()
}

/**
 * Starts the fake on a port.
 *
 * @param {number} port - Port on 127.0.0.1
 * @returns {Promise<http.Server>} - Server
 */
export function startFakeMuse(port) {
	const server = http.createServer((request, response) => {
		let body = ''
		request.on('data', (chunk) => (body += chunk))
		request.on('end', () => {
			const authorised = request.headers.authorization === `Bearer ${FAKE_KEY}`
			const status =
				request.method === 'POST' && request.url === '/v1/messages' ? (authorised ? 200 : 401) : 404
			const payload =
				status === 200
					? answer(JSON.parse(body).messages)
					: { type: 'error', error: { type: 'authentication_error', message: 'bad key' } }
			response.writeHead(status, { 'Content-Type': 'application/json' })
			response.end(JSON.stringify(payload))
		})
	})
	return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)))
}
