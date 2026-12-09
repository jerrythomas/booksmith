import { rangeFor, svgElementFor } from '../../src/review/dom.js'

/** Name of the CSS highlight holding open annotations (styled with ::highlight in base.css). */
export const HIGHLIGHT = 'booksmith-annotations'

/** Open, anchored thread roots on this page. */
const shown = (annotation, content) =>
	annotation.target.content === content &&
	annotation.thread === annotation.id &&
	annotation.status === 'open' &&
	!annotation.orphaned

/**
 * Highlights the page's open annotations without touching the article's text: quotes through the
 * CSS Custom Highlight API, diagram elements with a `data-annotated` attribute.
 *
 * @param {Element} article - Element holding the rendered page
 * @param {Array<Object>} annotations - Resolved annotations from the API
 * @param {string} content - This page's content id
 */
export function paint(article, annotations, content) {
	const open = annotations.filter((annotation) => shown(annotation, content))
	const ranges = open
		.filter((annotation) => !annotation.anchor.svg)
		.map((annotation) => rangeFor(article, annotation.anchor))
		.filter(Boolean)
	if (globalThis.CSS?.highlights) CSS.highlights.set(HIGHLIGHT, new Highlight(...ranges))

	article
		.querySelectorAll('[data-annotated]')
		.forEach((element) => element.removeAttribute('data-annotated'))
	for (const annotation of open.filter((a) => a.anchor.svg)) {
		svgElementFor(article, annotation.anchor.svg)?.setAttribute('data-annotated', '')
	}
}

/**
 * Scrolls an annotation into view.
 *
 * @param {Element} article - Element holding the rendered page
 * @param {Object} annotation - Resolved annotation
 */
export function reveal(article, annotation) {
	const { anchor } = annotation
	const element = anchor.svg
		? svgElementFor(article, anchor.svg)
		: rangeFor(article, anchor)?.startContainer.parentElement
	element?.scrollIntoView({ block: 'center' })
}
