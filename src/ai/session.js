/**
 * A conversation about a book: each user message runs one agent turn against the same changeset,
 * so follow-up messages revise the same draft. Used by `booksmith ai` and the preview's chat.
 */
import { loadBook } from '../core/io.js'
import { createChangeset, saveDraft } from '../changes/changeset.js'
import { createToolbox } from './tools.js'
import { runTurn } from './agent.js'
import { systemPrompt, userMessage } from './prompt.js'

/** A one-line summary from the model's last words. */
const summaryFrom = (text) => text.split('\n')[0].trim().slice(0, 72)

/** Names the draft from the model's last words (once) and keeps it when it has edits. */
function keepDraft(root, changeset, lastText) {
	if (!changeset.summary && lastText) changeset.summary = summaryFrom(lastText)
	if (changeset.edits.length) saveDraft(root, changeset)
}

/**
 * Sends one message and runs the turn, keeping the draft when it has edits.
 *
 * @param {Object} options - Conversation state and the message
 * @param {string} options.root - Book folder
 * @param {{ createMessage: Function }} options.client - Messages client
 * @param {string} options.text - What the reader asked
 * @param {Object} [options.scope] - Page, selection or book, and an optional review packet
 * @param {Object} [options.changeset] - Draft to continue (a new one by default)
 * @param {Array<Object>} [options.messages] - Conversation so far (extended in place)
 * @param {number} [options.budget] - Tokens allowed for the turn
 * @yields {Object} - Agent events, then `{ type: 'changeset', changeset }`
 */
export async function* converse({
	root,
	client,
	text,
	scope,
	changeset = createChangeset(),
	messages = [],
	budget
}) {
	const book = await loadBook(root)
	const toolbox = await createToolbox({ root, changeset })
	messages.push(userMessage(text, scope))
	let lastText = ''
	for await (const event of runTurn({
		client,
		toolbox,
		system: systemPrompt({ book }),
		messages,
		budget
	})) {
		if (event.type === 'text') lastText = event.text
		yield event
	}
	keepDraft(root, changeset, lastText)
	yield { type: 'changeset', changeset }
}
