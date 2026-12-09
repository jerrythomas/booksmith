import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { runCLI } from '../../src/cli.js'
import {
	createChangeset,
	proposeEdit,
	proposeFile,
	saveDraft
} from '../../src/changes/changeset.js'
import { decide, saveChangeset } from '../../src/changes/apply.js'

const FLOW = '02-architecture/01-data-flow.md'

describe('booksmith changes', () => {
	let root
	let stdout
	let stderr
	let saved
	let draft

	beforeEach(() => {
		root = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-changes-cli-'))
		fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), root, { recursive: true })
		saved = createChangeset({ summary: 'Cap retries' })
		proposeEdit(saved, root, {
			path: FLOW,
			old_string: 'retries are unbounded',
			new_string: 'retries are capped at 5'
		})
		saveChangeset(saved, root)
		draft = createChangeset({ summary: 'Add a runbook' })
		proposeFile(draft, root, {
			path: '03-runbook.md',
			content: '# Runbook\n\nRestart the ledger.\n'
		})
		const rejected = proposeEdit(draft, root, {
			path: '01-overview.md',
			old_string: 'Settle every',
			new_string: 'Settle each'
		})
		decide(draft, rejected.id, false)
		saveDraft(root, draft)
		stdout = vi.spyOn(console, 'log').mockImplementation(() => {})
		stderr = vi.spyOn(console, 'error').mockImplementation(() => {})
		process.exitCode = undefined
	})

	afterEach(() => {
		stdout.mockRestore()
		stderr.mockRestore()
		process.exitCode = undefined
		fs.rmSync(root, { recursive: true, force: true })
	})

	const printed = () => stdout.mock.calls.map((call) => call.join(' ')).join('\n')
	const changes = (...args) => runCLI(['node', 'booksmith', 'changes', ...args])

	it('lists changesets oldest first with status, edit count and summary', async () => {
		expect(await changes('list', root)).toBe(0)

		expect(printed().split('\n')).toEqual([
			`${saved.id}  saved  1 edit   Cap retries`,
			`${draft.id}  draft  2 edits  Add a runbook`
		])
	})

	it('shows each edit with its decision and what it changes', async () => {
		expect(await changes('show', draft.id, root)).toBe(0)

		const text = printed()
		expect(text).toContain(`${draft.id} · draft · Add a runbook`)
		expect(text).toContain('Edit 1 · new file 03-runbook.md · undecided')
		expect(text).toContain('+ Restart the ledger.')
		expect(text).toContain('Edit 2 · replace in 01-overview.md · rejected')
		expect(text).toContain('- Settle every')
		expect(text).toContain('+ Settle each')
	})

	it('undoes a saved changeset', async () => {
		expect(await changes('undo', saved.id, root)).toBe(0)

		expect(fs.readFileSync(path.join(root, FLOW), 'utf8')).toContain('retries are unbounded')
		expect(printed()).toBe(`Undid ${saved.id}: restored ${FLOW}`)
	})

	it('says so when there are none, and fails clearly on unknown ids', async () => {
		const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-changes-empty-'))
		try {
			expect(await changes('list', empty)).toBe(0)
			expect(printed()).toBe('No changesets yet')
		} finally {
			fs.rmSync(empty, { recursive: true, force: true })
		}
		expect(await changes('show', 'cs_01NOPE00000000000000000000', root)).toBe(1)
		expect(stderr).toHaveBeenCalledWith('Error: No changeset cs_01NOPE00000000000000000000')
	})
})
