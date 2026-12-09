import fs from 'fs'
import http from 'http'
import path from 'path'
import { resolveInside } from '../utils/paths.js'

const MEDIA_TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.txt': 'text/plain; charset=utf-8',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.gif': 'image/gif',
	'.webp': 'image/webp',
	'.ico': 'image/x-icon'
}

/** The page's inline JSON data block is not script, so CSP can forbid inline scripts entirely. */
export const SECURITY_HEADERS = {
	'X-Content-Type-Options': 'nosniff',
	'Content-Security-Policy': [
		"default-src 'self'",
		"script-src 'self'",
		"style-src 'self' 'unsafe-inline'",
		"img-src 'self' data:",
		"connect-src 'self'",
		"object-src 'none'",
		"base-uri 'none'",
		"frame-ancestors 'none'"
	].join('; ')
}

/**
 * The file a request path maps to inside the root, or null. Paths are decoded, folders map to
 * their index.html, and anything outside the root (after resolving symlinks) or missing is null.
 *
 * @param {string} root - Folder being served
 * @param {string} pathname - Request path
 * @returns {string|null} - Absolute file path
 */
export function fileFor(root, pathname) {
	try {
		const decoded = decodeURIComponent(pathname)
		if (decoded.includes('\0')) return null
		const target = resolveInside(root, `.${decoded}`)
		return fs.statSync(target).isDirectory() ? resolveInside(target, 'index.html') : target
	} catch {
		return null
	}
}

/**
 * Sends a file or a 404.
 *
 * @param {string} root - Folder being served
 * @param {http.IncomingMessage} request - Request
 * @param {http.ServerResponse} response - Response
 */
function serveFile(root, request, response) {
	const file = fileFor(root, new URL(request.url, 'http://localhost').pathname)
	if (!file) {
		response.writeHead(404, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' })
		response.end('Not found')
		return
	}
	const type = MEDIA_TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream'
	response.writeHead(200, {
		...SECURITY_HEADERS,
		'Content-Type': type,
		'Cache-Control': 'no-cache'
	})
	if (request.method === 'HEAD') response.end()
	else fs.createReadStream(file).pipe(response)
}

/**
 * The handler for a path: an exact route, else the longest `<prefix>/*` route the path is under.
 *
 * @param {Record<string, Function>} routes - Routes by path
 * @param {string} pathname - Request path
 * @returns {Function|undefined} - Handler
 */
function routeFor(routes, pathname) {
	if (routes[pathname]) return routes[pathname]
	const prefix = Object.keys(routes)
		.filter((key) => key.endsWith('/*') && pathname.startsWith(key.slice(0, -1)))
		.sort((a, b) => b.length - a.length)[0]
	return prefix && routes[prefix]
}

/**
 * Starts an HTTP server for a built site. `routes` maps paths to handlers (live reload, the review
 * API); a key ending in `/*` also matches every path under it. Everything else is served from
 * `root`.
 *
 * @param {{ root: string, port?: number, host?: string, routes?: Record<string, Function> }} options
 * @returns {Promise<{ url: string, close: () => Promise<void>, server: http.Server }>} - Server
 */
export function createStaticServer({ root, port = 4321, host = '127.0.0.1', routes = {} }) {
	const server = http.createServer((request, response) => {
		const { pathname } = new URL(request.url, 'http://localhost')
		const route = routeFor(routes, pathname)
		if (route) return route(request, response)
		if (request.method !== 'GET' && request.method !== 'HEAD') {
			response.writeHead(405, { ...SECURITY_HEADERS, Allow: 'GET, HEAD' })
			return response.end()
		}
		return serveFile(root, request, response)
	})

	return new Promise((resolve, reject) => {
		server.once('error', reject)
		server.listen(port, host, () => {
			const address = server.address()
			const close = () =>
				new Promise((done) => {
					server.closeAllConnections()
					server.close(() => done())
				})
			resolve({ url: `http://${host}:${address.port}/`, close, server })
		})
	})
}
