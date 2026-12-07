/**
 * Shared pieces of the preview's JSON APIs (annotations, chat, changesets).
 *
 * Any page open in the reader's browser can send requests to 127.0.0.1, so writes are accepted
 * only from the preview's own pages: the Host must be a loopback name (defeating DNS rebinding),
 * the Origin must be that same host, and the body must be JSON (which browsers only send
 * cross-origin after a CORS preflight this server never approves). Bodies are capped at 64 KB,
 * and nothing is written on a preview reachable from other machines.
 */
import { SECURITY_HEADERS } from './server.js'

export const MAX_BODY = 64 * 1024
const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]'])

/** An error answered with its HTTP status and message. */
export class ApiError extends Error {
	constructor(status, message) {
		super(message)
		this.status = status
	}
}

/** Throws an ApiError. */
export const fail = (status, message) => {
	throw new ApiError(status, message)
}

/** Fails with `status` unless `ok`. */
export function ensure(ok, message, status = 400) {
	if (!ok) fail(status, message)
}

/** Sends a JSON response. */
export function send(response, status, body) {
	response.writeHead(status, {
		...SECURITY_HEADERS,
		...(status === 413 ? { Connection: 'close' } : {}),
		'Content-Type': 'application/json; charset=utf-8'
	})
	response.end(JSON.stringify(body))
}

/** Whether the request names the preview on a loopback host and comes from that same origin. */
function sameOrigin(request) {
	const host = request.headers.host ?? ''
	const loopback = LOOPBACK.has(host.replace(/:\d+$/, ''))
	return loopback && request.headers.origin === `http://${host}`
}

const isJson = (request) =>
	(request.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase() === 'application/json'

/**
 * Refuses a write unless it comes from one of the preview's own pages, as JSON.
 *
 * @param {Object} request - Incoming request
 * @param {boolean} writable - Whether the preview accepts writes (loopback interface only)
 * @param {string} [what] - What is being written, for the messages
 */
export function checkWrite(request, writable, what = 'Changes') {
	ensure(writable, `${what} are read-only on a preview reachable from other machines`, 403)
	ensure(sameOrigin(request), `${what} can only be written from the preview itself`, 403)
	ensure(isJson(request), `Send ${what.toLowerCase()} as application/json`, 415)
}

/**
 * Reads a JSON body of at most 64 KB.
 *
 * @param {Object} request - Incoming request
 * @returns {Promise<any>} - Parsed body
 */
export function readJson(request) {
	return new Promise((resolve, reject) => {
		const chunks = []
		let size = 0
		request.on('data', (chunk) => {
			size += chunk.length
			// past the limit: stop keeping the body but drain it, so the client still gets the 413
			if (size > MAX_BODY) reject(new ApiError(413, 'Requests are limited to 64 KB'))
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

/**
 * Runs an action and sends its result, or its API error as `{ error }`. Anything unexpected is
 * reported to `onError` and answered with a generic 500, so one bad request never stops the
 * preview.
 *
 * @param {Object} response - Server response
 * @param {() => Promise<[number, any]>} run - The action: resolves to a status and a body
 * @param {Function} onError - Hears about unexpected failures
 * @param {string} [failure] - The 500 message
 */
export async function respond(response, run, onError, failure = 'The request failed') {
	try {
		const [status, body] = await run()
		send(response, status, body)
	} catch (error) {
		if (error instanceof ApiError) return send(response, error.status, { error: error.message })
		onError(error)
		return send(response, 500, { error: failure })
	}
}

/** Answers 405 with the methods allowed. */
export function notAllowed(response, allow) {
	response.writeHead(405, { ...SECURITY_HEADERS, Allow: allow })
	response.end()
}
