import path from 'path'
import { visit } from 'unist-util-visit'
import { extractHeadings } from './headings.js'
import { isEmaki, sceneIds } from './emaki.js'

const SCHEME = /^[a-z][a-z\d+.-]*:/i
const MARKDOWN = /\.(md|markdown)$/i
const LANDING_PAGE = /^(readme|index)\.(md|markdown)$/i
export const CLOBBER_PREFIX = 'user-content-'

/**
 * Site route of a Markdown file: `a/b.md` → `/a/b/`, a folder's README.md/index.md → `/a/`.
 *
 * @param {string} file - `/`-separated path relative to the book folder
 * @returns {string} - Absolute route with a trailing slash
 */
export function siteRoute(file) {
	const parts = file.split('/')
	const name = parts.pop()
	const segments = LANDING_PAGE.test(name) ? parts : [...parts, name.replace(MARKDOWN, '')]
	return segments.length === 0 ? '/' : `/${segments.map(encodeURIComponent).join('/')}/`
}

/**
 * Indexes what links can point at: each page with its heading ids (and scene ids on emaki
 * pages), and each asset.
 *
 * @param {{ contents?: Array<Object>, assets?: Array<Object> }} book - Book
 * @returns {{ pages: Map<string, Set<string>>, assets: Set<string> }} - Link targets
 */
export function indexBook(book) {
	return {
		pages: new Map(
			(book.contents ?? []).map((item) => [
				item.file,
				new Set([
					...extractHeadings(item.content ?? '').map((heading) => heading.id),
					...(isEmaki(item) ? sceneIds(item.content ?? '') : [])
				])
			])
		),
		assets: new Set((book.assets ?? []).map((asset) => asset.file))
	}
}

/**
 * Decodes percent-escapes in a link path, keeping the raw text when an escape is malformed.
 *
 * @param {string} value - Link path
 * @returns {string} - Decoded path
 */
function safeDecode(value, decode = decodeURI) {
	try {
		return decode(value)
	} catch {
		return value
	}
}

/**
 * The book-relative file a link path points at, or null when it leaves the book folder.
 *
 * @param {string} rawPath - Link path without fragment ('' for a same-page link)
 * @param {string} from - File of the page containing the link
 * @returns {string|null} - Normalised `/`-separated path
 */
export function targetFile(rawPath, from) {
	if (!rawPath) return from
	const joined = path.posix.join(path.posix.dirname(from), safeDecode(rawPath.split('?')[0]))
	const target = path.posix.normalize(joined)
	return target === '..' || target.startsWith('../') ? null : target
}

/**
 * Checks a Markdown target and fragment against the index.
 *
 * @param {string} target - Book-relative Markdown file
 * @param {string} [fragment] - Heading id
 * @param {Object} index - Result of indexBook
 * @returns {Object} - `{ kind: 'page', target, fragment }` or `{ reason }`
 */
function resolvePage(target, fragment, index) {
	const ids = index.pages.get(target)
	if (!ids) return { reason: 'file-not-found' }
	if (fragment && !ids.has(fragment)) return { reason: 'fragment-not-found' }
	return { kind: 'page', target, fragment }
}

/**
 * Resolves a same-page `#fragment` against the ids actually in the rendered page. Sanitising
 * prefixes user-written ids (and footnotes) with `user-content-`, so a link to `#x` follows the
 * element to `#user-content-x`.
 *
 * @param {string} fragment - Fragment without '#'
 * @param {Set<string>} pageIds - Ids present in the rendered page
 * @returns {Object} - `{ kind: 'self', fragment }` or `{ reason }`
 */
function resolveSamePage(fragment, pageIds) {
	if (!fragment || pageIds.has(fragment)) return { kind: 'self', fragment }
	const prefixed = `${CLOBBER_PREFIX}${fragment}`
	return pageIds.has(prefixed)
		? { kind: 'self', fragment: prefixed }
		: { reason: 'fragment-not-found' }
}

/**
 * Collects every id in a hast tree.
 *
 * @param {Object} tree - hast root
 * @returns {Set<string>} - Ids
 */
function idsIn(tree) {
	const ids = new Set()
	visit(tree, 'element', (node) => {
		if (typeof node.properties.id === 'string') ids.add(node.properties.id)
	})
	return ids
}

/**
 * An href's path and decoded fragment. Markdown percent-encodes destinations, while heading ids
 * keep their letters (josé, not jos%C3%A9).
 *
 * @param {string} href - Link as written
 * @returns {[string, string|undefined]} - Path and fragment
 */
function splitHref(href) {
	const [rawPath, encoded] = href.split('#', 2)
	return [rawPath, encoded && safeDecode(encoded, decodeURIComponent)]
}

/**
 * Resolves a relative href against the page it appears on.
 *
 * @param {string} href - Link as written
 * @param {string} from - File of the page containing the link
 * @param {Object} index - Result of indexBook
 * @param {Set<string>} pageIds - Ids present in the rendered page
 * @returns {Object} - `{ kind, target, fragment }` when valid, `{ reason }` when broken
 */
function resolve(href, from, index, pageIds) {
	const [rawPath, fragment] = splitHref(href)
	if (!rawPath) return resolveSamePage(fragment, pageIds)
	const target = targetFile(rawPath, from)
	if (target === null) return { reason: 'outside-book' }
	if (MARKDOWN.test(target)) return resolvePage(target, fragment, index)
	return index.assets.has(target) ? { kind: 'asset', target } : { reason: 'file-not-found' }
}

/**
 * How each target rewrites a valid link (`rawPath` is non-empty; same-page links are untouched).
 */
const REWRITE = {
	epub: (rawPath, hash, resolved) =>
		resolved.kind === 'page'
			? `${rawPath.replace(MARKDOWN, '.xhtml')}${hash}`
			: `${rawPath}${hash}`,
	site: (rawPath, hash, resolved) =>
		resolved.kind === 'page' ? `${siteRoute(resolved.target)}${hash}` : `/${resolved.target}`
}

/**
 * The href a valid link gets in the given target. Same-page links are left as written.
 *
 * @param {'site'|'epub'} target - Output target
 * @param {string} href - Link as written
 * @param {Object} resolved - Result of resolve
 * @returns {string} - Rewritten href
 */
function rewrite(target, href, resolved) {
	const [rawPath] = href.split('#', 1)
	if (!rawPath) return resolved.fragment ? `#${resolved.fragment}` : href
	return REWRITE[target](rawPath, resolved.fragment ? `#${resolved.fragment}` : '', resolved)
}

/**
 * Whether an anchor's href is a relative link into the book (not external, absolute or empty).
 *
 * @param {unknown} href - href property value
 * @returns {boolean} - True for links the plugin should resolve
 */
export function isRelative(href) {
	return typeof href === 'string' && href !== '' && !SCHEME.test(href) && !href.startsWith('/')
}

/**
 * Records a broken link. In the EPUB a dangling reference makes the package invalid, so the link
 * is replaced by its text.
 *
 * @param {{ target: string, context: Object }} options - Plugin options
 * @param {string} href - Link as written
 * @param {string} reason - Why it is broken
 * @param {[Object, number, Object]} location - The anchor, its index and its parent
 * @returns {number|undefined} - Index to continue at after unwrapping
 */
function reportBroken({ target, context }, href, reason, [node, position, parent]) {
	context.broken.push({ from: context.item.id, href, reason })
	if (target !== 'epub') return undefined
	parent.children.splice(position, 1, ...node.children)
	return position
}

/**
 * Rehype plugin: rewrites relative links for the target and records broken ones. In the EPUB a
 * broken link is replaced by its text, since a dangling reference makes the package invalid.
 * `context.item` is the page being rendered; broken links are pushed to `context.broken`.
 *
 * @param {{ target: 'site'|'epub', index: Object, context: Object }} options - Plugin options
 * @returns {Function} - Transformer
 */
export function rehypeLinks({ target, index, context }) {
	return (tree) => {
		const pageIds = idsIn(tree)
		visit(tree, 'element', (node, position, parent) => {
			const href = node.tagName === 'a' ? node.properties.href : undefined
			if (!isRelative(href)) return undefined

			const resolved = resolve(href, context.item.file ?? '', index, pageIds)
			if (resolved.reason)
				return reportBroken({ target, context }, href, resolved.reason, [node, position, parent])
			node.properties.href = rewrite(target, href, resolved)
			return undefined
		})
	}
}
