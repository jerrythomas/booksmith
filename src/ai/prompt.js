/**
 * What the editing agent is told: the book and its conventions, and that it changes files only by
 * proposing edits a person reviews. User messages carry their scope (the page, a selection, the
 * whole book) and, optionally, an attached review packet.
 */

/**
 * The system prompt for a book.
 *
 * @param {{ book: Object }} options - Loaded book
 * @returns {string} - System prompt
 */
export function systemPrompt({ book }) {
	const pages = book.contents.map((item) => `- ${item.file}: ${item.title}`).join('\n')
	return `You are an editor working on "${book.metadata.title}", a book written as a folder of Markdown pages with SVG diagrams. Readers see it as a website and an EPUB.

Pages, in reading order:
${pages}

How to work:
- Read before you change anything: use list_pages, read_page, read_asset, search and list_annotations.
- Change files only through propose_edit and propose_file. Proposals are drafts and are never written until a person reviews and saves them, so explain what you changed and why.
- Prefer small propose_edit replacements; copy old_string exactly from read_page and include enough surrounding text to make it unique.
- Keep each page's front matter, heading structure and voice. Pages are numbered by their file names (01-, 02-); new pages follow the same scheme.
- SVG diagrams must be plain, self-contained SVG: no scripts, event handlers or external references.
- When an edit addresses review annotations, pass their ids in resolves.
- If a request is unclear or would need large rewrites, ask before proposing.`
}

/** The scope line for a request. */
function scopeLine(scope = {}) {
	if (scope.type === 'page') return `Scope: the page ${scope.path}.`
	if (scope.type === 'selection') return `Scope: this passage of ${scope.path}:\n> ${scope.quote}`
	return null
}

/**
 * A user message with its scope and any attached review packet.
 *
 * @param {string} text - What the reader asked
 * @param {{ type?: 'book'|'page'|'selection', path?: string, quote?: string, packet?: Object }} [scope]
 *   Where the request applies, and a review packet to act on
 * @returns {{ role: 'user', content: string }} - Message
 */
export function userMessage(text, scope = {}) {
	const parts = [scopeLine(scope), text]
	if (scope.packet) {
		parts.push(
			`Review packet (JSON):\n${JSON.stringify(scope.packet)}\n\nAddress these annotations; for each edit, list the ids it addresses in resolves.`
		)
	}
	return { role: 'user', content: parts.filter(Boolean).join('\n\n') }
}
