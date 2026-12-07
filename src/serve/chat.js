/**
 * The preview's chat and changeset API:
 *   GET  /_booksmith/api/chat/status          is chat enabled, which model, notice acknowledged
 *   POST /_booksmith/api/chat/notice          acknowledge that the book will be sent to Meta
 *   POST /_booksmith/api/chat                 one agent turn, streamed as Server-Sent Events
 *   GET  /_booksmith/api/changesets/<id>      a changeset
 *   GET  /_booksmith/api/changesets/<id>/preview   its pages, rendered
 *   POST /_booksmith/api/changesets/<id>/decide    accept or reject one edit
 *   POST /_booksmith/api/changesets/<id>/save      save it into the book
 *   POST /_booksmith/api/changesets/<id>/discard   drop the draft
 *
 * The key stays in this process: no response carries it. Without one, chat answers 503 and makes
 * no request. Writes go through the shared guard (api.js).
 */
import fs from 'fs'
import path from 'path'
import { ensure, fail, checkWrite, readJson, respond, send, notAllowed, ApiError } from './api.js'
import { SECURITY_HEADERS } from './server.js'
import { MISSING_KEY, createMuseClient } from '../ai/client.js'
import { converse } from '../ai/session.js'
import { createChangeset, loadDraft, saveDraft } from '../changes/changeset.js'
import { previewChangeset } from '../changes/preview.js'
import { decide, saveChangeset, SaveRefused, UnsafeSvgError } from '../changes/apply.js'
import { resolveAnnotations } from '../review/resolve.js'
import { buildPacket } from '../review/packet.js'

export const CHAT_PATH = '/_booksmith/api/chat'
export const CHANGESETS_PATH = '/_booksmith/api/changesets'
export const NOTICE =
	"This book's content will be sent to Meta's Model API (Muse). Acknowledge to continue."
const ID = /^cs_[0-9A-Z]{26}$/
const MAX_TEXT = 8000

const noticeFile = (folder) => path.join(folder, '.booksmith', 'ai-notice')
const acknowledged = (folder) => fs.existsSync(noticeFile(folder))

/** What the chat panel needs to know; never the key. */
function status({ folder, ai }) {
	const enabled = Boolean(ai.apiKey)
	return {
		enabled,
		model: ai.model,
		noticeAcknowledged: acknowledged(folder),
		...(enabled ? {} : { message: MISSING_KEY })
	}
}

function acknowledge({ folder }) {
	fs.mkdirSync(path.dirname(noticeFile(folder)), { recursive: true })
	fs.writeFileSync(noticeFile(folder), `${new Date().toISOString()}\n`)
	return { acknowledged: true }
}

const SCOPES = ['book', 'page', 'selection']
const isShortText = (value, max) =>
	value === undefined || (typeof value === 'string' && value.length <= max)

/** A request's scope, keeping only known fields; `review` attaches the open review comments. */
async function scopeFor(folder, input = {}) {
	const type = input.type ?? 'book'
	ensure(SCOPES.includes(type), `Unknown scope: ${type}`)
	ensure(isShortText(input.path, 500) && isShortText(input.quote, 2000), 'Invalid scope')
	const scope = { type, path: input.path, quote: input.quote }
	if (!input.review) return scope
	const { book, annotations } = await resolveAnnotations(folder)
	return { ...scope, packet: buildPacket(book, annotations, { status: 'open' }) }
}

/** The draft to continue, or a new one. */
function draftFor(folder, id) {
	if (!id) return createChangeset()
	ensure(ID.test(id), 'Invalid changeset id')
	ensure(
		fs.existsSync(path.join(folder, '.booksmith', 'changesets', `${id}.json`)),
		'No such changeset',
		404
	)
	const changeset = loadDraft(folder, id)
	ensure(changeset.status === 'draft', `${id} is ${changeset.status}`, 409)
	return changeset
}

/** Checks a chat request before anything is streamed or sent to Muse. */
async function prepareTurn(context, request) {
	checkWrite(request, context.writable, 'Chat requests')
	const input = await readJson(request)
	ensure(context.ai.apiKey, MISSING_KEY, 503)
	if (!acknowledged(context.folder)) throw new ApiError(409, NOTICE)
	ensure(
		typeof input.text === 'string' && input.text.trim() && input.text.length <= MAX_TEXT,
		'A message needs text'
	)
	const changeset = draftFor(context.folder, input.changeset)
	ensure(!context.busy.has(changeset.id), 'This draft is already being worked on', 409)
	return { text: input.text, scope: await scopeFor(context.folder, input.scope), changeset }
}

/** Streams one turn as Server-Sent Events. */
async function streamTurn(context, { text, scope, changeset }, response) {
	const { folder, ai, createClient, conversations, busy, onError } = context
	const messages = conversations.get(changeset.id) ?? []
	busy.add(changeset.id)
	response.writeHead(200, {
		...SECURITY_HEADERS,
		'Content-Type': 'text/event-stream',
		'Cache-Control': 'no-cache'
	})
	const write = (event) => response.write(`data: ${JSON.stringify(event)}\n\n`)
	try {
		const client = createClient({
			apiKey: ai.apiKey,
			model: ai.model,
			baseURL: ai.baseUrl ?? undefined
		})
		const turn = { root: folder, client, text, scope, changeset, messages, budget: ai.budget }
		for await (const event of converse(turn)) write(event)
		conversations.set(changeset.id, messages)
	} catch (error) {
		onError(error)
		write({ type: 'error', message: 'The chat request failed' })
	} finally {
		busy.delete(changeset.id)
		response.end()
	}
}

/** Answers a refused chat request: the notice gets its own flag so the panel can ask. */
function sendRefusal(response, error, onError) {
	if (!(error instanceof ApiError)) {
		onError(error)
		return send(response, 500, { error: 'The chat request failed' })
	}
	return send(response, error.status, {
		error: error.message,
		...(error.message === NOTICE && { notice: true })
	})
}

/** Acknowledges the data notice (a write). */
const acknowledgeNotice = (context, request, response) =>
	respond(
		response,
		() => {
			checkWrite(request, context.writable, 'Chat requests')
			return [200, acknowledge(context)]
		},
		context.onError
	)

/** Checks a chat request and, if it may go ahead, streams the turn. */
async function startTurn(context, request, response) {
	let turn
	try {
		turn = await prepareTurn(context, request)
	} catch (error) {
		return sendRefusal(response, error, context.onError)
	}
	return streamTurn(context, turn, response)
}

/** Chat routes by method and the path after /_booksmith/api/chat. */
const CHAT_ROUTES = {
	'GET /status': (context, request, response) => send(response, 200, status(context)),
	'POST /notice': acknowledgeNotice,
	'POST ': startTurn
}

function chatHandler(context) {
	return (request, response) => {
		const route = new URL(request.url, 'http://localhost').pathname.slice(CHAT_PATH.length)
		const handler = CHAT_ROUTES[`${request.method} ${route}`]
		if (!handler) return notAllowed(response, 'GET, POST')
		return handler(context, request, response)
	}
}

/** A kept changeset, 404 when there is none. */
function changesetById(folder, id) {
	const exists =
		ID.test(id) && fs.existsSync(path.join(folder, '.booksmith', 'changesets', `${id}.json`))
	ensure(exists, 'No such changeset', 404)
	return loadDraft(folder, id)
}

/** Runs a save-like step, answering refusals (conflicts, stale edits, unsafe SVG) with 409. */
function refusable(run) {
	try {
		return run()
	} catch (error) {
		if (error instanceof SaveRefused || error instanceof UnsafeSvgError) fail(409, error.message)
		throw error
	}
}

const CHANGESET_ACTIONS = {
	'GET ': ({ changeset }) => changeset,
	'GET preview': ({ changeset, folder }) => previewChangeset(changeset, folder),
	'POST decide': async ({ changeset, folder, request }) => {
		const { edit, accepted } = await readJson(request)
		ensure(changeset.status === 'draft', `${changeset.id} is ${changeset.status}`, 409)
		ensure([true, false, null].includes(accepted), 'accepted must be true, false or null')
		refusable(() => decide(changeset, edit, accepted))
		saveDraft(folder, changeset)
		return changeset
	},
	'POST save': ({ changeset, folder, author }) =>
		refusable(() => saveChangeset(changeset, folder, { author })),
	'POST discard': ({ changeset, folder }) => {
		ensure(changeset.status === 'draft', `${changeset.id} is ${changeset.status}`, 409)
		changeset.status = 'discarded'
		saveDraft(folder, changeset)
		return changeset
	}
}

function changesetsHandler(context) {
	return (request, response) => {
		const [id = '', action = ''] = new URL(request.url, 'http://localhost').pathname
			.slice(CHANGESETS_PATH.length + 1)
			.split('/')
		const handler = CHANGESET_ACTIONS[`${request.method} ${action}`]
		if (!handler) return notAllowed(response, 'GET, POST')
		return respond(
			response,
			async () => {
				if (request.method === 'POST') checkWrite(request, context.writable, 'Changes')
				const changeset = changesetById(context.folder, id)
				return [200, await handler({ ...context, changeset, request })]
			},
			context.onError,
			'The changeset request failed'
		)
	}
}

/**
 * The chat and changeset handlers for the preview.
 *
 * @param {Object} options - Settings
 * @param {string} options.folder - Book folder
 * @param {{ apiKey: string|null, model: string, budget?: number }} options.ai - AI settings
 * @param {string} options.author - Who saves (resolved annotations)
 * @param {boolean} options.writable - Whether writes are allowed (loopback interface only)
 * @param {Function} [options.createClient] - Messages client factory (tests)
 * @param {Function} [options.onError] - Hears about unexpected failures
 * @returns {{ chat: Function, changesets: Function }} - Request handlers
 */
export function chatApi({
	folder,
	ai,
	author,
	writable,
	createClient = createMuseClient,
	onError = () => {}
}) {
	const context = {
		folder,
		ai,
		author,
		writable,
		createClient,
		onError,
		conversations: new Map(),
		busy: new Set()
	}
	return { chat: chatHandler(context), changesets: changesetsHandler(context) }
}
