/**
 * Paged reading (the one-page and two-page layouts): the article stays one element — annotations,
 * search and deep links keep working on it — and is laid out with CSS columns inside a clipped
 * viewport. Each column is a page; a view shows one page, or two side by side (a spread) where
 * they fit. Turning a page scrolls the viewport by one view.
 */

const GAP_REM = 3
/** A page is never narrower than this, so a spread falls back to one page on small screens. */
const MIN_PAGE_REM = 26
/** Room kept under the page for the page controls. */
const CONTROLS_PX = 76
const KEY_STEP = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }
/** Keys and clicks inside these belong to them, not to page turning. */
const OWNED =
	'input, textarea, select, [contenteditable=""], [contenteditable="true"], dialog[open], [role="dialog"], [role="tree"], [role="radiogroup"], [role="listbox"], [role="menu"]'
const INTERACTIVE = 'a, button, input, textarea, select, summary, [tabindex], [data-zoomable]'

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Pixels in one rem. */
const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16

/** The reading measure (max line length) in pixels. */
function measurePx(article) {
	const value = getComputedStyle(article).getPropertyValue('--reading-measure').trim()
	return (parseFloat(value) || 46) * (value.endsWith('px') ? 1 : remPx())
}

/**
 * The page geometry for the space available.
 *
 * @param {Object} book - Paging state (`viewport`, `article`, `spread`)
 * @returns {{ columns: number, page: number, gap: number, height: number }} - Pages per view,
 *   page width, gap and page height in pixels
 */
function geometry({ viewport, article, spread }) {
	const gap = GAP_REM * remPx()
	const available = viewport.parentElement.clientWidth
	const columns = spread && available >= 2 * MIN_PAGE_REM * remPx() + gap ? 2 : 1
	const page = Math.min(measurePx(article), (available - (columns - 1) * gap) / columns)
	const top = viewport.getBoundingClientRect().top + window.scrollY
	const height = Math.max(240, window.innerHeight - top - CONTROLS_PX)
	return { columns, page: Math.floor(page), gap, height: Math.floor(height) }
}

/** Tells the listener which pages are shown. */
function report(book) {
	const first = book.view * book.columns + 1
	book.onChange({ first, last: Math.min(first + book.columns - 1, book.count), count: book.count })
}

/** Shows a view (clamped), gliding unless asked not to or the reader prefers less motion. */
function show(book, view, smooth = true) {
	book.view = Math.min(Math.max(0, view), book.views - 1)
	const behavior = smooth && !reducedMotion() ? 'smooth' : 'instant'
	book.viewport.scrollTo({ left: book.view * book.stride, behavior })
	report(book)
}

/** Lays the article out as pages for the space it has, keeping the reader's place. */
function layout(book) {
	const place = book.views > 1 ? book.view / book.views : 0
	const { columns, page, gap, height } = geometry(book)
	const { viewport } = book
	viewport.classList.add('is-paged')
	viewport.style.setProperty('--page-width', `${page}px`)
	viewport.style.setProperty('--page-gap', `${gap}px`)
	viewport.style.setProperty('--page-height', `${height}px`)
	viewport.style.setProperty('--page-columns', String(columns))
	viewport.style.width = `${columns * page + (columns - 1) * gap}px`
	book.columns = columns
	book.stride = columns * (page + gap)
	book.count = Math.max(1, Math.round((viewport.scrollWidth + gap) / (page + gap)))
	book.views = Math.ceil(book.count / columns)
	show(book, Math.round(place * book.views), false)
}

/** Turns one view forward or back; past either end, opens the next or previous chapter. */
function turn(book, step) {
	const view = book.view + step
	if (view >= 0 && view < book.views) return show(book, view)
	const chapter = step > 0 ? book.next : book.prev
	if (chapter) location.assign(chapter)
	return undefined
}

/** Whether an event belongs to something other than the page. */
const owned = (event) => Boolean(event.target.closest?.(OWNED))
const modified = (event) => event.altKey || event.ctrlKey || event.metaKey
/** Whether a key press is someone else's: already handled, a shortcut, or in a field or widget. */
const notOurs = (event) => event.defaultPrevented || modified(event) || owned(event)
/** ← → PageUp PageDown turn one way or the other; Space forward, Shift+Space back. */
const stepOf = (event) =>
	event.key === ' ' ? (event.shiftKey ? -1 : 1) : (KEY_STEP[event.key] ?? 0)

/** The turn a key asks for, or 0. */
const keyStep = (event) => (notOurs(event) ? 0 : stepOf(event))

const hasSelection = () => String(window.getSelection?.() ?? '').length > 0

/** Whether a click is on a link, button or zoomable figure inside the page. */
function onPageControl(book, event) {
	const hit = event.target.closest?.(INTERACTIVE)
	return Boolean(hit) && book.viewport.contains(hit)
}

/** Whether a click belongs to something on the page, a widget, or a text selection. */
function keepsClick(book, event) {
	return event.button !== 0 || owned(event) || onPageControl(book, event) || hasSelection()
}

/**
 * The turn a click asks for: the outer fifth of the page on either side. Links, buttons and
 * zoomable figures on the page keep their clicks (only those inside the page: the main element
 * around it is focusable too), and so does a click that ends a text selection.
 */
function clickStep(book, event) {
	if (keepsClick(book, event)) return 0
	const box = book.viewport.getBoundingClientRect()
	const x = (event.clientX - box.left) / box.width
	if (x > 0.8) return 1
	return x < 0.2 ? -1 : 0
}

/** Listens for what turns pages and what changes them; returns a function that stops listening. */
function listen(book) {
	const relayout = () => layout(book)
	const onKey = (event) => {
		const step = keyStep(event)
		if (!step) return
		event.preventDefault()
		turn(book, step)
	}
	const onClick = (event) => {
		const step = clickStep(book, event)
		if (step) turn(book, step)
	}
	const resized = new ResizeObserver(relayout)
	resized.observe(book.viewport.parentElement)
	// text size, width and face change the page count
	const attributes = new MutationObserver(relayout)
	attributes.observe(document.documentElement, {
		attributes: true,
		attributeFilter: ['data-size', 'data-measure', 'data-face']
	})
	window.addEventListener('keydown', onKey)
	book.viewport.addEventListener('click', onClick)
	document.fonts?.ready.then(relayout)
	return () => {
		resized.disconnect()
		attributes.disconnect()
		window.removeEventListener('keydown', onKey)
		book.viewport.removeEventListener('click', onClick)
	}
}

/**
 * Starts paged reading.
 *
 * @param {HTMLElement} viewport - Clipping box around the article
 * @param {HTMLElement} article - The article
 * @param {{ spread?: boolean, prev?: string|null, next?: string|null,
 *   onChange?: (state: { first: number, last: number, count: number }) => void }} options - Two
 *   pages or one; the previous and next chapter routes; hears the pages shown
 * @returns {{ stop: () => void, next: () => void, previous: () => void }} - Controls
 */
export function startPages(viewport, article, options = {}) {
	const book = {
		viewport,
		article,
		spread: Boolean(options.spread),
		prev: options.prev ?? null,
		next: options.next ?? null,
		onChange: options.onChange ?? (() => {}),
		...{ view: 0, views: 1, count: 1, stride: 1, columns: 1 }
	}
	const unlisten = listen(book)
	layout(book)
	return {
		next: () => turn(book, 1),
		previous: () => turn(book, -1),
		stop: () => {
			unlisten()
			viewport.classList.remove('is-paged')
			viewport.removeAttribute('style')
			viewport.scrollLeft = 0
		}
	}
}
