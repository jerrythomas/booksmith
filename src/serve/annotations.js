/**
 * The review annotation API of `booksmith serve`:
 *   GET   /_booksmith/api/annotations[?content=<id>]  annotations with their current anchors
 *   POST  /_booksmith/api/annotations                 create an annotation or reply
 *   PATCH /_booksmith/api/annotations/<id>            change status, body or replacement
 *
 * Any page open in the reader's browser can send requests to 127.0.0.1, so writes are accepted
 * only from the preview's own pages: the Host must be a loopback name (defeating DNS rebinding),
 * the Origin must be that same host, and the body must be JSON (which browsers only send
 * cross-origin after a CORS preflight this server never approves). Bodies are capped at 64 KB.
 * The author is the preview's, never the client's.
 */
import { loadBook } from '../core/io.js'
import { SECURITY_HEADERS } from './server.js'
import {
	createRecord,
	appendRecord,
	readRecords,
	foldRecords,
	readAnnotations,
	STATUSES
} from '../review/store.js'
import { resolveAnnotations } from '../review/resolve.js'

export const ANNOTATIONS_PATH = '/_booksmith/api/annotations'
const MAX_BODY = 64 * 1024
const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]'])

class ApiError extends Error {
	constructor(status, message) {
		super(message)
		this.status = status
	}
}

const fail = (status, message) => {
	throw new ApiError(status, message)
}

function send(response, status, body) {
	response.writeHead(status, {
		...SECURITY_HEADERS,
		...(status === 413 ? { Connection: 'close' } : {}),
		'Content-Type': 'application/json; charset=utf-8'
	})
	response.end(JSON.stringify(body))
}

/** Fails with `status` unless `ok`. */
function ensure(ok, message, status = 400) {
	if (!ok) fail(status, message)
}

/** Whether the request names the preview on a loopback host and comes from that same origin. */
function sameOrigin(request) {
	const host = request.headers.host ?? ''
	const loopback = LOOPBACK.has(host.replace(/:\d+$/, ''))
	return loopback && request.headers.origin === `http://${host}`
}

const isJson = (request) =>
	(request.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase() === 'application/json'

/** Refuses a write unless it comes from one of the preview's own pages, as JSON. */
function checkWrite(request, writable) {
	ensure(writable, 'Annotations are read-only on a preview reachable from other machines', 403)
	ensure(sameOrigin(request), 'Annotations can only be written from the preview itself', 403)
	ensure(isJson(request), 'Send annotations as application/json', 415)
}

/** Reads a JSON body of at most 64 KB. */
function readJson(request) {
	return new Promise((resolve, reject) => {
		const chunks = []
		let size = 0
		request.on('data', (chunk) => {
			size += chunk.length
			// past the limit: stop keeping the body but drain it, so the client still gets the 413
			if (size > MAX_BODY) reject(new ApiError(413, 'Annotation requests are limited to 64 KB'))
			else chunks.push(chunk)
		})
		request.on('end', () => {
			try {
				resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
			} catch {
				reject(new ApiError(400, 'The request body is not valid JSON'))
			}
		})
		request.on('error', reject)
	})
}

const isText = (value, max) => typeof value === 'string' && value.length <= max
const isOptionalText = (value, max) => value === undefined || value === null || isText(value, max)
const isOffset = (value) => Number.isInteger(value) && value >= 0
const hasText = (value, max) => isText(value, max) && value.trim() !== ''

const isContext = (value) => isOptionalText(value, 256)
const validQuote = (quote) =>
	hasText(quote?.exact, 2000) && isContext(quote.prefix) && isContext(quote.suffix)
const validPosition = (position) =>
	isOffset(position?.start) && isOffset(position?.end) && position.start < position.end

/** A quote target, keeping only known fields. */
function quoteTarget({ quote, position }) {
	ensure(validQuote(quote), 'A text annotation needs a quote')
	ensure(validPosition(position), 'Invalid quote position')
	return {
		quote: { exact: quote.exact, prefix: quote.prefix ?? '', suffix: quote.suffix ?? '' },
		position: { start: position.start, end: position.end },
		svg: null
	}
}

const SVG_FIELDS = { label: 500, source: 1000, elementId: 500, text: 1000 }

/** A diagram target, keeping only known fields. */
function svgTarget({ svg }) {
	const clean = {}
	for (const [field, max] of Object.entries(SVG_FIELDS)) {
		ensure(isOptionalText(svg[field], max), `Invalid diagram ${field}`)
		clean[field] = svg[field] ?? null
	}
	ensure(
		clean.source || clean.elementId || clean.text,
		'A diagram annotation needs an element or an image'
	)
	return { quote: null, position: null, svg: clean }
}

/** The quote or diagram part of a target. */
function located(input) {
	if (input.svg) return svgTarget(input)
	ensure(input.quote, 'An annotation needs a quote or a diagram element')
	return quoteTarget(input)
}

/** Validates a target against the book's pages. */
function cleanTarget(input, pages) {
	ensure(input && typeof input === 'object', 'An annotation needs a target')
	ensure(pages.has(input.content), `Unknown page: ${input.content}`)
	ensure(input.heading === null || isText(input.heading, 500), 'Invalid heading')
	return { content: input.content, heading: input.heading, ...located(input) }
}

/** Whether `thread` is an annotation on the target's page. */
const knownThread = (folder, content, thread) =>
	foldRecords(readRecords(folder, content).records).some((annotation) => annotation.id === thread)

/** A new record, with the store's own validation reported as a 400. */
function newRecord(fields) {
	try {
		return createRecord(fields)
	} catch (error) {
		return fail(400, error.message)
	}
}

async function create(folder, author, input) {
	const book = await loadBook(folder)
	const target = cleanTarget(input.target, new Set(book.contents.map((item) => item.id)))
	ensure(
		input.thread === undefined || knownThread(folder, target.content, input.thread),
		'Unknown thread'
	)
	ensure(isOptionalText(input.replacement, 10000), 'Invalid replacement')
	const { kind, body, replacement, thread } = input
	return appendRecord(folder, newRecord({ target, kind, body, author, replacement, thread }))
}

/** Only the fields an edit may change, when present. */
const editFields = ({ body, replacement }) => ({
	...(body === undefined ? {} : { body }),
	...(replacement === undefined ? {} : { replacement })
})

/** The update record for a PATCH body: a status change, or an edit of body and replacement. */
function updateOp(id, input, author) {
	const base = { v: 1, id, author, created: new Date().toISOString() }
	if (input.status !== undefined) {
		ensure(STATUSES.includes(input.status), `Invalid status: ${input.status}`)
		return { ...base, op: 'status', status: input.status }
	}
	ensure(input.body === undefined || hasText(input.body, MAX_BODY), 'Invalid edit')
	ensure(isOptionalText(input.replacement, 10000), 'Invalid replacement')
	return { ...base, op: 'edit', ...editFields(input) }
}

function update(folder, author, id, input) {
	const annotation = readAnnotations(folder).annotations.find((a) => a.id === id)
	ensure(annotation, 'No such annotation', 404)
	const { content } = annotation.target
	appendRecord(folder, updateOp(id, input, author), content)
	return foldRecords(readRecords(folder, content).records).find((a) => a.id === id)
}

async function list(folder, url) {
	const content = url.searchParams.get('content')
	const { annotations, warnings } = await resolveAnnotations(folder)
	return {
		annotations: content ? annotations.filter((a) => a.target?.content === content) : annotations,
		warnings
	}
}

function notAllowed(response) {
	response.writeHead(405, { ...SECURITY_HEADERS, Allow: 'GET, POST, PATCH' })
	response.end()
}

/**
 * Runs an action and sends its result, or its API error as `{ error }`. Anything unexpected is
 * logged and answered with a generic 500, so one bad request never stops the preview.
 */
async function respond(response, run, onError) {
	try {
		const [status, body] = await run()
		send(response, status, body)
	} catch (error) {
		if (error instanceof ApiError) return send(response, error.status, { error: error.message })
		onError(error)
		return send(response, 500, { error: 'The annotation request failed' })
	}
}

/** Handlers by method and by whether the path names one annotation. */
const ACTIONS = {
	'GET list': async ({ folder, url }) => [200, await list(folder, url)],
	'POST list': async ({ folder, author, request, writable }) => {
		checkWrite(request, writable)
		return [201, await create(folder, author, await readJson(request))]
	},
	'PATCH item': async ({ folder, author, request, writable, id }) => {
		checkWrite(request, writable)
		return [200, update(folder, author, id, await readJson(request))]
	}
}

/**
 * The request handler for the annotation API.
 *
 * @param {{ folder: string, author: string, writable: boolean, onError?: Function }} options -
 *   Book folder, the preview's author, whether writes are allowed (only on a loopback interface),
 *   and who to tell about unexpected failures
 * @returns {(request: Object, response: Object) => Promise<void>|void} - Handler
 */
export function annotationsApi({ folder, author, writable, onError = () => {} }) {
	return (request, response) => {
		const url = new URL(request.url, 'http://localhost')
		const id = url.pathname.slice(ANNOTATIONS_PATH.length + 1) || null
		const action = ACTIONS[`${request.method} ${id ? 'item' : 'list'}`]
		if (!action) return notAllowed(response)
		return respond(response, () => action({ folder, author, writable, request, url, id }), onError)
	}
}
