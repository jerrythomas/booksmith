import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { createChangeset, proposeEdit, proposeFile } from '../../src/changes/changeset.js'
import { previewChangeset } from '../../src/changes/preview.js'

const FLOW = '02-architecture/01-data-flow.md'

describe('changeset preview', () => {
	let root

	beforeEach(() => {
		root = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-preview-cs-'))
		fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), root, { recursive: true })
	})

	afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

	it('renders the edited pages as they would be, leaving the book untouched', async () => {
		const original = fs.readFileSync(path.join(root, FLOW), 'utf8')
		const changeset = createChangeset()
		proposeEdit(changeset, root, {
			path: FLOW,
			old_string: 'retries are unbounded',
			new_string: 'retries are **capped at 5**'
		})
		proposeFile(changeset, root, {
			path: '03-runbook.md',
			content: '# Runbook\n\nRestart the ledger.\n'
		})

		const pages = await previewChangeset(changeset, root)

		expect(Object.keys(pages).sort()).toEqual(['02-architecture/01-data-flow.md', '03-runbook.md'])
		expect(pages[FLOW].html).toContain('retries are <strong>capped at 5</strong>')
		expect(pages['03-runbook.md'].html).toContain('<h1 id="runbook">Runbook</h1>')
		expect(fs.readFileSync(path.join(root, FLOW), 'utf8')).toBe(original)
		expect(fs.existsSync(path.join(root, '03-runbook.md'))).toBe(false)
	})

	it('re-renders pages that embed an edited diagram, through the sanitiser', async () => {
		const changeset = createChangeset()
		proposeFile(changeset, root, {
			path: '02-architecture/diagram.svg',
			content:
				'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><script>alert(1)</script><text onclick="x()">Dead letters</text></svg>'
		})

		const pages = await previewChangeset(changeset, root)

		expect(Object.keys(pages)).toContain(FLOW)
		expect(pages[FLOW].html).toContain('Dead letters')
		expect(pages[FLOW].html).not.toMatch(/<script|onclick/)
	})

	it('renders nothing for a changeset whose edits are all rejected', async () => {
		const changeset = createChangeset()
		const edit = proposeEdit(changeset, root, {
			path: FLOW,
			old_string: 'unbounded',
			new_string: 'capped'
		})
		edit.accepted = false

		expect(await previewChangeset(changeset, root)).toEqual({})
	})
})
