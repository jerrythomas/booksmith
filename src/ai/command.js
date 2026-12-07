/**
 * `booksmith ai "<instruction>"`: one headless agent turn over a book. It drafts a changeset for
 * review (`booksmith changes show <id>`), or saves it straight away with `--yes`.
 */
import fs from 'fs'
import { aiConfig } from './config.js'
import { createMuseClient, MissingKeyError } from './client.js'
import { converse } from './session.js'
import { readPacket } from '../review/packet.js'
import { saveChangeset } from '../changes/apply.js'
import { resolveAuthor, gitUserName } from '../review/author.js'

export const MISSING_KEY_CLI =
	'Set MUSE_API_KEY before running booksmith ai (in the environment or a .env file)'

/** A one-line note about a tool call. */
const toolLine = ({ name, input = {}, isError }) =>
	`  · ${name} ${input.path ?? input.query ?? ''}`.trimEnd() +
	(isError ? ' (failed; the model was told)' : '')

const plural = (count) => `${count} ${count === 1 ? 'edit' : 'edits'}`

/** What each event adds to the report and to the outcome. */
const ON_EVENT = {
	tool: (event, log) => log(toolLine(event)),
	text: (event, log) => log(event.text),
	stopped: (event, log) => log(event.reason),
	error: (event, log, outcome) => (outcome.error = event.message),
	changeset: (event, log, outcome) => (outcome.changeset = event.changeset)
}

/** Runs the turn, reporting as it goes; returns the changeset and any request error. */
async function runTurnReporting(options, log) {
	const outcome = { changeset: null, error: null }
	for await (const event of converse(options)) ON_EVENT[event.type]?.(event, log, outcome)
	return outcome
}

/** What to say, and do, once the turn is over. */
function finish(changeset, opts, log) {
	if (!changeset.edits.length) return log('No changes proposed.')
	if (!opts.yes) {
		return log(
			`Drafted ${changeset.id} (${plural(changeset.edits.length)}). Review it with: booksmith changes show ${changeset.id}`
		)
	}
	const author = resolveAuthor({
		flag: opts.author,
		env: opts.env,
		git: () => gitUserName(opts.folder)
	})
	const { written } = saveChangeset(changeset, opts.folder, { author, git: opts.git })
	return log(`Saved ${changeset.id}: ${written.join(', ')}`)
}

/** The Muse client for the run, refusing early when there is no key. */
function clientFor(opts, createClient) {
	const config = aiConfig({ env: opts.env ?? process.env, model: opts.model })
	if (!config.apiKey) throw new MissingKeyError(MISSING_KEY_CLI)
	return {
		client: createClient({
			apiKey: config.apiKey,
			model: config.model,
			baseURL: config.baseUrl ?? undefined
		}),
		budget: config.budget
	}
}

/** The request's scope: the whole book, with the review packet when one is attached. */
const bookScope = (reviewPacket) => ({
	type: 'book',
	packet: reviewPacket ? readPacket(fs.readFileSync(reviewPacket, 'utf8')) : undefined
})

/** The error for a failed request, noting the draft kept so far. */
function requestFailed(error, changeset) {
	const kept = changeset.edits.length ? ` (draft ${changeset.id} kept)` : ''
	return new Error(`Muse request failed: ${error}${kept}`)
}

/**
 * Runs `booksmith ai`.
 *
 * @param {string} instruction - What to do
 * @param {Object} opts - folder, reviewPacket, yes, git, model, author, env
 * @param {{ log: Function, createClient?: Function }} deps - Where to print, and the client
 *   factory (replaceable in tests)
 * @returns {Promise<{ changeset: Object }>} - The changeset drafted (and saved with yes)
 */
export async function runAiCommand(instruction, opts, { log, createClient = createMuseClient }) {
	const { client, budget } = clientFor(opts, createClient)
	const scope = bookScope(opts.reviewPacket)
	const { changeset, error } = await runTurnReporting(
		{ root: opts.folder, client, text: instruction, scope, budget },
		log
	)
	if (error) throw requestFailed(error, changeset)
	finish(changeset, opts, log)
	return { changeset }
}
