import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import {
	createChangeset,
	proposeEdit,
	proposeFile,
	readVirtual,
	virtualFiles,
	saveDraft,
	loadDraft
} from '../../src/changes/changeset.js'

const FLOW = '02-architecture/01-data-flow.md'

describe('changesets', () => {
	let root
	let before

	/** Every file in the book with its bytes, to prove drafting writes nothing. */
	const snapshot = () =>
		Object.fromEntries(
			fs
				.readdirSync(root, { recursive: true })
				.filter((file) => fs.statSync(path.join(root, file)).isFile())
				.map((file) => [file, fs.readFileSync(path.join(root, file), 'utf8')])
		)

	beforeEach(() => {
		root = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-changes-'))
		fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), root, { recursive: true })
		before = snapshot()
	})

	afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

	it('starts as an empty draft with an id', () => {
		const changeset = createChangeset({ summary: 'Cap retries', resolves: ['01ABC'] })

		expect(changeset).toEqual({
			id: expect.stringMatching(/^cs_[0-9A-Z]{26}$/),
			status: 'draft',
			summary: 'Cap retries',
			resolves: ['01ABC'],
			base: {},
			edits: []
		})
	})

	it('records a unique replacement without touching the file, and remembers the original', () => {
		const changeset = createChangeset()
		const edit = proposeEdit(changeset, root, {
			path: FLOW,
			old_string: 'retries are unbounded',
			new_string: 'retries are capped at 5'
		})

		expect(edit).toEqual({
			id: 1,
			path: FLOW,
			op: 'replace',
			old: 'retries are unbounded',
			new: 'retries are capped at 5',
			accepted: null
		})
		expect(changeset.base[FLOW]).toMatch(/^[0-9a-f]{64}$/)
		expect(readVirtual(changeset, root, FLOW)).toContain('Today retries are capped at 5, which')
		expect(snapshot()).toEqual(before)
	})

	it('applies later edits to the drafted text, not the file on disk', () => {
		const changeset = createChangeset()
		proposeEdit(changeset, root, { path: FLOW, old_string: 'unbounded', new_string: 'capped at 5' })
		proposeEdit(changeset, root, {
			path: FLOW,
			old_string: 'capped at 5',
			new_string: 'capped at 3'
		})

		expect(readVirtual(changeset, root, FLOW)).toContain('retries are capped at 3')
		expect(snapshot()).toEqual(before)
	})

	it.each([
		['text that is not there', { old_string: 'no such words', new_string: 'x' }, /not found/],
		['text that occurs more than once', { old_string: 'e', new_string: 'x' }, /occurs \d+ times/],
		[
			'a replacement identical to the original',
			{ old_string: 'Queues', new_string: 'Queues' },
			/identical/
		],
		['an empty search', { old_string: '', new_string: 'x' }, /empty/]
	])('refuses %s, with a message the model can act on', (_name, input, message) => {
		const changeset = createChangeset()

		expect(() => proposeEdit(changeset, root, { path: FLOW, ...input })).toThrow(message)
		expect(changeset.edits).toEqual([])
	})

	it('refuses edits outside the book or to files it may not write', () => {
		const changeset = createChangeset()

		expect(() =>
			proposeEdit(changeset, root, { path: '../escape.md', old_string: 'a', new_string: 'b' })
		).toThrow(/outside the book/)
		expect(() => proposeFile(changeset, root, { path: '.booksmith/x.md', content: 'x' })).toThrow(
			/cannot be written/
		)
		expect(() =>
			proposeEdit(changeset, root, { path: 'missing.md', old_string: 'a', new_string: 'b' })
		).toThrow(/does not exist/)
	})

	it('drafts new files and whole-file rewrites, which later edits build on', () => {
		const changeset = createChangeset()
		proposeFile(changeset, root, {
			path: '03-runbook.md',
			content: '# Runbook\n\nRestart the ledger.\n'
		})
		proposeEdit(changeset, root, {
			path: '03-runbook.md',
			old_string: 'ledger',
			new_string: 'gateway'
		})

		expect(readVirtual(changeset, root, '03-runbook.md')).toBe(
			'# Runbook\n\nRestart the gateway.\n'
		)
		expect(changeset.base['03-runbook.md']).toBeNull()
		expect(virtualFiles(changeset, root)).toEqual({
			'03-runbook.md': '# Runbook\n\nRestart the gateway.\n'
		})
		expect(fs.existsSync(path.join(root, '03-runbook.md'))).toBe(false)
	})

	it('leaves out rejected edits from the drafted text', () => {
		const changeset = createChangeset()
		const edit = proposeEdit(changeset, root, {
			path: FLOW,
			old_string: 'unbounded',
			new_string: 'capped'
		})
		edit.accepted = false

		expect(readVirtual(changeset, root, FLOW)).toBe(before[FLOW])
	})

	it('keeps drafts under .booksmith/changesets so a refresh does not lose them', () => {
		const changeset = createChangeset({ summary: 'Cap retries' })
		proposeEdit(changeset, root, { path: FLOW, old_string: 'unbounded', new_string: 'capped' })
		saveDraft(root, changeset)

		expect(fs.existsSync(path.join(root, '.booksmith', 'changesets', `${changeset.id}.json`))).toBe(
			true
		)
		expect(loadDraft(root, changeset.id)).toEqual(changeset)
		expect(() => loadDraft(root, '../../etc/passwd')).toThrow(/Invalid changeset id/)
	})
})
