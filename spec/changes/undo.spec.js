import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { execFileSync } from 'child_process'
import {
	createChangeset,
	proposeEdit,
	proposeFile,
	loadDraft
} from '../../src/changes/changeset.js'
import { saveChangeset, undoChangeset } from '../../src/changes/apply.js'
import { readAnnotations } from '../../src/review/store.js'
import { annotate } from '../review/helpers.js'

const FLOW = '02-architecture/01-data-flow.md'

describe('git commits and undo', () => {
	let root
	const read = (file) => fs.readFileSync(path.join(root, file))
	const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()

	beforeEach(() => {
		root = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-undo-'))
		fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), root, { recursive: true })
	})

	afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

	it('commits exactly the files it wrote, leaving other staged work alone', () => {
		git('init', '-q')
		git('config', 'user.name', 'Test')
		git('config', 'user.email', 'test@example.com')
		git('add', '.')
		git('commit', '-q', '-m', 'initial')
		fs.appendFileSync(path.join(root, '01-overview.md'), '\nUnrelated work in progress.\n')
		git('add', '01-overview.md')

		const changeset = createChangeset({ summary: 'Cap retries' })
		proposeEdit(changeset, root, { path: FLOW, old_string: 'unbounded', new_string: 'capped at 5' })
		proposeFile(changeset, root, { path: '03-runbook.md', content: '# Runbook\n' })
		const { commit } = saveChangeset(changeset, root, { git: true })

		expect(git('log', '-1', '--format=%B')).toBe(`docs: Cap retries\n\nChangeset: ${changeset.id}`)
		expect(git('show', '--name-only', '--format=', 'HEAD').split('\n').sort()).toEqual([
			'02-architecture/01-data-flow.md',
			'03-runbook.md'
		])
		expect(commit).toBe(git('rev-parse', 'HEAD'))
		expect(git('diff', '--cached', '--name-only')).toBe('01-overview.md')
	})

	it('refuses --git outside a git repository, before writing anything', () => {
		const original = read(FLOW)
		const changeset = createChangeset()
		proposeEdit(changeset, root, { path: FLOW, old_string: 'unbounded', new_string: 'capped' })

		expect(() => saveChangeset(changeset, root, { git: true })).toThrow(
			/not inside a git repository/
		)
		expect(read(FLOW)).toEqual(original)
	})

	it('undoes a save byte for byte, removing new files and reopening annotations', async () => {
		const comment = await annotate(root, '02-architecture/01-data-flow', 'retries are unbounded')
		const original = read(FLOW)
		const changeset = createChangeset({ resolves: [comment.id] })
		proposeEdit(changeset, root, { path: FLOW, old_string: 'unbounded', new_string: 'capped' })
		proposeFile(changeset, root, { path: 'new/03-runbook.md', content: '# Runbook\n' })
		saveChangeset(changeset, root)

		const result = undoChangeset(root, changeset.id)

		expect(result.restored.sort()).toEqual(['02-architecture/01-data-flow.md', 'new/03-runbook.md'])
		expect(read(FLOW)).toEqual(original)
		expect(fs.existsSync(path.join(root, 'new', '03-runbook.md'))).toBe(false)
		expect(loadDraft(root, changeset.id).status).toBe('undone')
		expect(readAnnotations(root).annotations[0].status).toBe('open')
	})

	it('refuses to undo over edits made after the save', () => {
		const changeset = createChangeset()
		proposeEdit(changeset, root, { path: FLOW, old_string: 'unbounded', new_string: 'capped' })
		saveChangeset(changeset, root)
		fs.appendFileSync(path.join(root, FLOW), '\nLater work.\n')

		expect(() => undoChangeset(root, changeset.id)).toThrow(
			/changed since the save: 02-architecture\/01-data-flow.md/
		)
		expect(read(FLOW).toString()).toContain('Later work.')
	})

	it('only undoes saved changesets', () => {
		const changeset = createChangeset()
		proposeEdit(changeset, root, { path: FLOW, old_string: 'unbounded', new_string: 'capped' })
		saveChangeset(changeset, root)
		undoChangeset(root, changeset.id)

		expect(() => undoChangeset(root, changeset.id)).toThrow(/is undone, not saved/)
	})
})
