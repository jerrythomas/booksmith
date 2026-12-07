/** The live preview's chat and changeset API (see src/serve/chat.js). */
const CHAT = '/_booksmith/api/chat'
const CHANGESETS = '/_booksmith/api/changesets'
const JSON_HEADERS = { 'Content-Type': 'application/json' }

async function call(url, options = {}) {
	const response = await fetch(url, { ...options, headers: JSON_HEADERS })
	const body = await response.json().catch(() => ({}))
	if (!response.ok) throw Object.assign(new Error(body.error ?? `The preview answered ${response.status}`), body)
	return body
}

const post = (url, body = {}) => call(url, { method: 'POST', body: JSON.stringify(body) })

/** Whether chat is enabled, the model, and whether this book's data notice was acknowledged. */
export const chatStatus = () => call(`${CHAT}/status`)

/** Acknowledges that the book's content will be sent to Meta's Model API. */
export const acknowledgeNotice = () => post(`${CHAT}/notice`)

/** Splits Server-Sent Events text into its JSON events, keeping any partial event. */
function parseEvents(buffer) {
	const blocks = buffer.split('\n\n')
	const rest = blocks.pop()
	const events = blocks.filter((block) => block.startsWith('data: ')).map((block) => JSON.parse(block.slice(6)))
	return { events, rest }
}

/**
 * Sends a chat message and calls `onEvent` for each streamed event.
 *
 * @param {{ text: string, scope: Object, changeset?: string }} input - Message, scope, draft id
 * @param {(event: Object) => void} onEvent - Receives tool, text, done, stopped, error and
 *   changeset events
 */
export async function streamChat(input, onEvent) {
	const response = await fetch(CHAT, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(input) })
	if (!response.ok) {
		const body = await response.json().catch(() => ({}))
		throw Object.assign(new Error(body.error ?? `The preview answered ${response.status}`), body)
	}
	const reader = response.body.getReader()
	const decoder = new TextDecoder()
	let buffer = ''
	for (;;) {
		const { value, done } = await reader.read()
		if (done) break
		const parsed = parseEvents(buffer + decoder.decode(value, { stream: true }))
		buffer = parsed.rest
		parsed.events.forEach(onEvent)
	}
}

/** A changeset, and the pages it changes as they would render. */
export const changeset = (id) => call(`${CHANGESETS}/${encodeURIComponent(id)}`)
export const changesetPreview = (id) => call(`${CHANGESETS}/${encodeURIComponent(id)}/preview`)

/** Accepts (true), rejects (false) or undecides (null) one edit. */
export const decideEdit = (id, edit, accepted) =>
	post(`${CHANGESETS}/${encodeURIComponent(id)}/decide`, { edit, accepted })

/** Saves the changeset into the book. */
export const saveChanges = (id) => post(`${CHANGESETS}/${encodeURIComponent(id)}/save`)

/** Drops the draft. */
export const discardChanges = (id) => post(`${CHANGESETS}/${encodeURIComponent(id)}/discard`)
