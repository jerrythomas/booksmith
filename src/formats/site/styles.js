/**
 * Book stylesheets on the reading site. Publisher CSS is written for a whole page
 * (`body { margin: 5% }`), so linked as-is it would restyle the reader's header and side panels.
 * Each listed stylesheet is rewritten to apply to the article only, and to load nothing from
 * outside the book.
 */
import path from 'path'
import postcss from 'postcss'
import { bookStyles } from '../../core/book.js'

/** Class on the article (viewer/Shell.svelte) that every book rule is confined to. */
const BOOK_CLASS = 'booksmith-book'
const SCOPE = `.${BOOK_CLASS}`

/** At-rules dropped: imports load other files, the rest have no place in a combined sheet. */
const DROPPED_AT_RULES = new Set(['import', 'charset', 'namespace', 'page'])
/**
 * Leading html / body / :root compounds (with any classes or ids attached): `html > body.x`. The
 * combinator after the last one stays, so `body > div` keeps its meaning.
 */
const PAGE_ROOT =
	/^(?:(?:html|body|:root)(?![\w-])[^\s>+~]*(?:\s*>?\s*(?=(?:html|body)(?![\w-])))?)+/
const KEYFRAMES = /keyframes$/i

/**
 * A selector confined to the article: page-level roots become the article itself, anything else
 * is looked for inside it.
 *
 * @param {string} selector - One selector (no commas)
 * @returns {string} - Confined selector
 */
function confineSelector(selector) {
	const trimmed = selector.trim()
	const rest = trimmed.replace(PAGE_ROOT, '').trim()
	return rest ? `${SCOPE} ${rest}` : SCOPE
}

/**
 * The site path of a url in a stylesheet, or null when it would load from outside the book.
 *
 * @param {string} url - The url as written
 * @param {string} folder - Book-relative folder of the stylesheet
 * @returns {string|null} - Site path, the url unchanged (data:), or null
 */
function siteUrl(url, folder) {
	if (/^data:/i.test(url)) return url
	// remote, protocol-relative, root-relative or any other scheme: not a file of the book
	if (/^([a-z][a-z\d+.-]*:|\/)/i.test(url)) return null
	const [, file, suffix] = url.match(/^([^?#]*)(.*)$/)
	const resolved = path.posix.normalize(path.posix.join(folder, file))
	if (resolved === '..' || resolved.startsWith('../')) return null
	return `/${resolved}${suffix}`
}

/** The url inside `url(…)`, without its quotes and surrounding space. */
const unquote = (inner) => inner.trim().replace(/^(['"])(.*)\1$/s, '$2')

/**
 * A declaration value with its urls pointed at the site, or null if any would leave the book.
 * A plain scan (no backtracking regex), so a hostile value costs linear time.
 *
 * @param {string} value - Declaration value
 * @param {string} folder - Book-relative folder of the stylesheet
 * @returns {string|null} - Rewritten value
 */
function rewriteUrls(value, folder) {
	const lower = value.toLowerCase()
	let out = ''
	let from = 0
	for (let start = lower.indexOf('url(', from); start >= 0; start = lower.indexOf('url(', from)) {
		const end = value.indexOf(')', start)
		if (end < 0) break
		const url = unquote(value.slice(start + 4, end))
		const target = siteUrl(url, folder)
		if (target === null) return null
		out +=
			value.slice(from, start) + (target === url ? value.slice(start, end + 1) : `url("${target}")`)
		from = end + 1
	}
	return out + value.slice(from)
}

/**
 * Rewrites one book stylesheet for the reading site: every rule confined to the article, urls
 * resolved against the stylesheet into site paths, and imports and remote loads dropped.
 *
 * @param {string} css - Stylesheet text (untrusted)
 * @param {string} file - Its book-relative path, which relative urls resolve against
 * @returns {string} - Confined CSS
 * @throws {Error} - When the CSS cannot be parsed
 */
export function confineStyles(css, file) {
	const folder = path.posix.dirname(file)
	const root = postcss.parse(css, { from: undefined })

	root.walkAtRules((rule) => {
		if (DROPPED_AT_RULES.has(rule.name.toLowerCase())) rule.remove()
	})
	root.walkDecls((decl) => {
		const value = rewriteUrls(decl.value, folder)
		if (value === null) decl.remove()
		else decl.value = value
	})
	root.walkRules((rule) => {
		const parent = rule.parent
		// keyframe steps (from, 50%) and nested rules are not page selectors
		if (parent.type === 'atrule' && KEYFRAMES.test(parent.name)) return
		if (parent.type === 'rule') return
		rule.selectors = rule.selectors.map(confineSelector)
	})
	return root.toString()
}

/**
 * The book's listed stylesheets (see bookStyles), confined and joined into one stylesheet for
 * the site. A stylesheet that cannot be parsed is skipped and reported.
 *
 * @param {Object} book - Book
 * @param {(file: string) => string} read - Reads a book file's text
 * @param {(message: string) => void} [onWarning] - Hears about skipped stylesheets
 * @returns {string|null} - CSS, or null when there is none
 */
export function siteStylesheet(book, read, onWarning = () => {}) {
	const sheets = bookStyles(book).flatMap((file) => {
		try {
			return [`/* ${file.replace(/\*\//g, '* /')} */\n${confineStyles(read(file), file)}`]
		} catch (error) {
			onWarning(`skipped ${file}: ${error.message}`)
			return []
		}
	})
	return sheets.length ? `${sheets.join('\n')}\n` : null
}
