/**
 * Tracks which section of the article the reader is on.
 *
 * The section named in the URL (deep link or outline click) stays current until the reader scrolls
 * by hand; otherwise the current section is the last heading that has passed near the top of the
 * viewport — or, in the paged layouts (pages.js), the last heading on or before the pages in view.
 * Only level 2 and 3 headings count, matching the page outline.
 */
const TOP_OFFSET = 120
const USER_INPUT = ['wheel', 'touchstart', 'keydown']

const headings = () => [...document.querySelectorAll('main article h2[id], main article h3[id]')]
const fromHash = () => decodeURIComponent(location.hash.slice(1)) || null

/**
 * Whether a heading has been reached: in the paged layouts (pages.js), when it is on or before the
 * pages in view; otherwise when it has passed the reading line near the top of the window.
 *
 * @returns {(heading: Element) => boolean} - Test
 */
function passedTest() {
	const pages = document.querySelector('.pages-viewport.is-paged')?.getBoundingClientRect()
	if (pages) return (heading) => heading.getBoundingClientRect().left < pages.right - 1
	return (heading) => heading.getBoundingClientRect().top <= TOP_OFFSET
}

/**
 * The last heading above the reading line, or the first heading.
 *
 * @returns {string|null} - Heading id
 */
function fromScroll() {
	const list = headings()
	const passed = list.filter(passedTest())
	return (passed.at(-1) ?? list[0])?.id ?? null
}

/**
 * Starts tracking and reports the current section id through `onChange`.
 *
 * @param {(id: string|null) => void} onChange - Called with the current section's heading id
 * @returns {() => void} - Stops tracking
 */
export function trackSections(onChange) {
	let pinned = fromHash()
	let frame = 0
	onChange(pinned ?? fromScroll())

	const onScroll = () => {
		if (pinned) return
		cancelAnimationFrame(frame)
		frame = requestAnimationFrame(() => onChange(fromScroll()))
	}
	const onHash = () => {
		pinned = fromHash()
		onChange(pinned ?? fromScroll())
	}
	const unpin = () => {
		pinned = null
	}

	// capture: the paged layouts scroll the page viewport, not the window
	addEventListener('scroll', onScroll, { passive: true, capture: true })
	addEventListener('hashchange', onHash)
	USER_INPUT.forEach((type) => addEventListener(type, unpin, { passive: true }))
	return () => {
		cancelAnimationFrame(frame)
		removeEventListener('scroll', onScroll, { capture: true })
		removeEventListener('hashchange', onHash)
		USER_INPUT.forEach((type) => removeEventListener(type, unpin))
	}
}
