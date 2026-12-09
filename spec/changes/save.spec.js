import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import {
	createChangeset,
	proposeEdit,
	proposeFile,
	loadDraft
} from '../../src/changes/changeset.js'
import { decide, saveChangeset } from '../../src/changes/apply.js'
import { readAnnotations } from '../../src/review/store.js'
import { annotate } from '../review/helpers.js'

const FLOW = '02-architecture/01-data-flow.md'
const OVERVIEW = '01-overview.md'

describe('saving a changeset', () => {
	let root
	const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')

	beforeEach(() => {
		root = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-save-'))
		fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), root, { recursive: true })
	})

	afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

	it('writes the accepted and undecided edits, and leaves out rejected ones', () => {
		const changeset = createChangeset({ summary: 'Tidy' })
		const cap = proposeEdit(changeset, root, {
			path: FLOW,
			old_string: 'unbounded',
			new_string: 'capped at 5'
		})
		const goals = proposeEdit(changeset, root, {
			path: OVERVIEW,
			old_string: 'Settle every',
			new_string: 'Settle each'
		})
		proposeFile(changeset, root, { path: '03-runbook.md', content: '# Runbook\n' })
		decide(changeset, cap.id, true)
		decide(changeset, goals.id, false)

		const result = saveChangeset(changeset, root)

		expect(result.written.sort()).toEqual(['02-architecture/01-data-flow.md', '03-runbook.md'])
		expect(read(FLOW)).toContain('retries are capped at 5')
		expect(read(OVERVIEW)).toContain('Settle every payment')
		expect(read('03-runbook.md')).toBe('# Runbook\n')
		expect(loadDraft(root, changeset.id).status).toBe('saved')
	})

	it('keeps the originals in history, noting files that did not exist', () => {
		const original = read(FLOW)
		const changeset = createChangeset()
		proposeEdit(changeset, root, { path: FLOW, old_string: 'unbounded', new_string: 'capped' })
		proposeFile(changeset, root, { path: '03-runbook.md', content: '# Runbook\n' })

		saveChangeset(changeset, root)

		const history = path.join(root, '.booksmith', 'history', changeset.id)
		expect(JSON.parse(fs.readFileSync(path.join(history, 'manifest.json'), 'utf8'))).toEqual({
			id: changeset.id,
			files: { [FLOW]: { existed: true }, '03-runbook.md': { existed: false } }
		})
		expect(fs.readFileSync(path.join(history, 'files', FLOW), 'utf8')).toBe(original)
		expect(
			fs.readdirSync(path.join(root, '02-architecture')).filter((f) => f.includes('.tmp'))
		).toEqual([])
	})

	it('marks the annotations it resolves as resolved', async () => {
		const comment = await annotate(root, '02-architecture/01-data-flow', 'retries are unbounded', {
			kind: 'suggestion',
			body: 'Cap at 5'
		})
		const changeset = createChangeset({ resolves: [comment.id] })
		proposeEdit(changeset, root, { path: FLOW, old_string: 'unbounded', new_string: 'capped at 5' })

		saveChangeset(changeset, root, { author: 'Muse' })

		const [annotation] = readAnnotations(root).annotations
		expect(annotation.status).toBe('resolved')
	})

	it('refuses to save an edit that no longer applies once an earlier one is rejected', () => {
		const original = read(FLOW)
		const changeset = createChangeset()
		const first = proposeEdit(changeset, root, {
			path: FLOW,
			old_string: 'unbounded',
			new_string: 'capped'
		})
		proposeEdit(changeset, root, {
			path: FLOW,
			old_string: 'are capped',
			new_string: 'are limited'
		})
		decide(changeset, first.id, false)

		expect(() => saveChangeset(changeset, root)).toThrow(
			/Edit 2 to 02-architecture\/01-data-flow.md no longer applies/
		)
		expect(read(FLOW)).toBe(original)
	})

	it('saves a changeset once', () => {
		const changeset = createChangeset()
		proposeEdit(changeset, root, { path: FLOW, old_string: 'unbounded', new_string: 'capped' })
		saveChangeset(changeset, root)

		expect(() => saveChangeset(changeset, root)).toThrow(/already saved/)
	})

	it('rejects decisions about edits it does not have', () => {
		expect(() => decide(createChangeset(), 7, true)).toThrow(/No edit 7/)
	})

	describe('conflicts', () => {
		it('refuses to save over a file changed since the draft, writing nothing', () => {
			const changeset = createChangeset()
			proposeEdit(changeset, root, {
				path: OVERVIEW,
				old_string: 'Settle every',
				new_string: 'Settle each'
			})
			proposeEdit(changeset, root, { path: FLOW, old_string: 'unbounded', new_string: 'capped' })
			fs.appendFileSync(path.join(root, FLOW), '\nAn edit made by hand meanwhile.\n')

			expect(() => saveChangeset(changeset, root)).toThrow(
				/changed since the draft: 02-architecture\/01-data-flow.md/
			)
			expect(read(OVERVIEW)).toContain('Settle every')
			expect(fs.existsSync(path.join(root, '.booksmith', 'history', changeset.id))).toBe(false)
		})

		it('refuses to create a file that appeared since the draft', () => {
			const changeset = createChangeset()
			proposeFile(changeset, root, { path: '03-runbook.md', content: '# Runbook\n' })
			fs.writeFileSync(path.join(root, '03-runbook.md'), '# Someone else’s runbook\n')

			expect(() => saveChangeset(changeset, root)).toThrow(/changed since the draft: 03-runbook.md/)
			expect(read('03-runbook.md')).toBe('# Someone else’s runbook\n')
		})
	})
})
