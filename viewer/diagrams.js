/** Article diagrams the lightbox can open: top-level inline SVGs and SVG images. */
const DIAGRAMS = ':scope svg:not(svg svg), :scope img[src$=".svg" i]'

/**
 * The accessible name of a diagram: its aria-label, alt text or SVG <title>.
 *
 * @param {Element} element - A diagram
 * @returns {string} - Its name, or "Diagram"
 */
function diagramLabel(element) {
	const names = [
		element.getAttribute('aria-label'),
		element.getAttribute('alt'),
		element.querySelector(':scope > title')?.textContent
	]
	return names.map((name) => name?.trim()).find(Boolean) ?? 'Diagram'
}

/**
 * Makes each diagram in the article reachable from the keyboard and marks it zoomable.
 * Runs after hydration; without JavaScript the diagrams stay plain images.
 *
 * @param {HTMLElement | undefined} article - The article element
 */
export function zoomableDiagrams(article) {
	for (const element of article?.querySelectorAll(DIAGRAMS) ?? []) {
		element.setAttribute('tabindex', '0')
		element.dataset.zoomable = ''
		if (!element.getAttribute('title')) element.setAttribute('title', 'Open to zoom')
	}
}

/**
 * The zoomable diagram an event target belongs to, with its accessible name.
 *
 * @param {EventTarget} target - Event target inside the article
 * @returns {{ element: Element, label: string } | null} - The diagram, if any
 */
export function diagramFor(target) {
	const element = target instanceof Element ? target.closest('[data-zoomable]') : null
	if (!element) return null
	return { element, label: diagramLabel(element) }
}
