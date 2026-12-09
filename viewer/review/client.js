/** The live preview's annotation API (see src/serve/annotations.js). */
const API = '/_booksmith/api/annotations'

async function call(url, options = {}) {
	const response = await fetch(url, {
		...options,
		headers: { 'Content-Type': 'application/json' }
	})
	const body = await response.json().catch(() => ({}))
	if (!response.ok) throw new Error(body.error ?? `The preview answered ${response.status}`)
	return body
}

/** Every annotation in the book, with its current anchor. */
export const listAnnotations = () => call(API)

/** Creates an annotation or a reply. */
export const createAnnotation = (input) =>
	call(API, { method: 'POST', body: JSON.stringify(input) })

/** Changes an annotation's status, body or replacement. */
export const updateAnnotation = (id, change) =>
	call(`${API}/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(change) })
