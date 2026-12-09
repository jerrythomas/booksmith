/**
 * Live smoke test against real Muse (Meta's Model API). Not part of the test suite: it makes a
 * paid request. Runs only when MUSE_API_KEY is set (environment or .env).
 *
 *   bun run smoke:muse
 *
 * On a temporary copy of the design-docs fixture it asks for one small edit, then checks that a
 * draft changeset came back with an edit to the right page and that no file was written.
 */
import fs from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'
import { aiConfig } from '../src/ai/config.js'
import { createMuseClient } from '../src/ai/client.js'
import { converse } from '../src/ai/session.js'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const FLOW = '02-architecture/01-data-flow.md'
const say = (line) => process.stdout.write(`${line}\n`)

const config = aiConfig({ cwd: repo })
if (!config.apiKey) {
	say('Skipped: MUSE_API_KEY is not set (environment or .env).')
	process.exit(0)
}

const book = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-muse-smoke-'))
fs.cpSync(path.join(repo, 'spec', 'fixtures', 'design-docs'), book, { recursive: true })
const before = fs.readFileSync(path.join(book, FLOW), 'utf8')
const fail = (message) => {
	process.stderr.write(`FAILED: ${message}\n`)
	process.exitCode = 1
}

try {
	const client = createMuseClient({ apiKey: config.apiKey, model: config.model })
	say(`Model: ${config.model}`)
	let changeset = null
	for await (const event of converse({
		root: book,
		client,
		text: `In ${FLOW}, change "retries are unbounded" so retries are capped at 5. Propose the edit; do not rewrite anything else.`,
		budget: 60_000
	})) {
		if (event.type === 'tool') say(`  · ${event.name}${event.isError ? ' (error)' : ''}`)
		if (event.type === 'text') say(`  ${event.text.split('\n')[0]}`)
		if (event.type === 'error') fail(`request failed: ${event.message}`)
		if (event.type === 'stopped') fail(event.reason)
		if (event.type === 'done')
			say(`  tokens: ${event.usage.input_tokens} in, ${event.usage.output_tokens} out`)
		if (event.type === 'changeset') changeset = event.changeset
	}
	const edits = changeset?.edits.filter((edit) => edit.path === FLOW) ?? []
	if (!edits.length) fail(`no edit to ${FLOW} was proposed`)
	if (fs.readFileSync(path.join(book, FLOW), 'utf8') !== before)
		fail('a file was written before review')
	if (!process.exitCode)
		say(`OK: ${changeset.id} drafts ${edits.length} edit(s) to ${FLOW}; nothing written.`)
} finally {
	fs.rmSync(book, { recursive: true, force: true })
}
