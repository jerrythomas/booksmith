import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { TOOLS, createToolbox } from '../../src/ai/tools.js'
import { createChangeset } from '../../src/changes/changeset.js'
import { annotate } from '../review/helpers.js'

const FLOW = '02-architecture/01-data-flow.md'

describe('agent tools', () => {
	let root
	let changeset
	let tools

	beforeEach(async () => {
		root = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-tools-'))
		fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), root, { recursive: true })
		changeset = createChangeset()
		tools = await createToolbox({ root, changeset })
	})

	afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

	const run = (name, input) => tools.run(name, input)

	it('describes every tool with a name, a description and an input schema', () => {
		expect(TOOLS.map((tool) => tool.name).sort()).toEqual([
			'list_annotations',
			'list_pages',
			'propose_edit',
			'propose_file',
			'read_asset',
			'read_page',
			'search'
		])
		for (const tool of TOOLS) {
			expect(tool.description.length).toBeGreaterThan(20)
			expect(tool.input_schema.type).toBe('object')
		}
	})

	it('lists the pages in reading order with their paths and headings', async () => {
		const pages = JSON.parse((await run('list_pages', {})).content)

		expect(pages.map((page) => page.path)).toEqual([
			'README.md',
			'01-overview.md',
			'02-architecture/README.md',
			'02-architecture/01-data-flow.md'
		])
		expect(pages[3]).toEqual({
			path: FLOW,
			title: 'Data Flow',
			headings: ['Data Flow', 'Queues', 'Settlement']
		})
	})

	it('reads a page as drafted, so the model sees its own earlier edits', async () => {
		expect((await run('read_page', { path: FLOW })).content).toContain('retries are unbounded')
		await run('propose_edit', { path: FLOW, old_string: 'unbounded', new_string: 'capped at 5' })

		expect((await run('read_page', { path: FLOW })).content).toContain('retries are capped at 5')
		expect(fs.readFileSync(path.join(root, FLOW), 'utf8')).toContain('retries are unbounded')
	})

	it('reads SVG diagrams as text and describes other images', async () => {
		expect((await run('read_asset', { path: '02-architecture/diagram.svg' })).content).toContain(
			'Ledger Service'
		)
		fs.writeFileSync(path.join(root, 'photo.png'), Buffer.from([137, 80, 78, 71]))
		expect((await run('read_asset', { path: 'photo.png' })).content).toBe(
			'photo.png is a binary image (4 bytes)'
		)
	})

	it('searches the book', async () => {
		const [hit] = JSON.parse((await run('search', { query: 'dead letter' })).content)

		expect(hit).toEqual(expect.objectContaining({ path: FLOW, section: 'Queues' }))
		expect(hit.snippet).toContain('dead-letter')
	})

	it('lists annotations with what they quote, filtered by status', async () => {
		const note = await annotate(root, '02-architecture/01-data-flow', 'retries are unbounded', {
			kind: 'suggestion',
			body: 'Cap at 5',
			replacement: 'retries are capped at 5'
		})

		const [annotation] = JSON.parse((await run('list_annotations', { status: 'open' })).content)
		expect(annotation).toEqual({
			id: note.id,
			kind: 'suggestion',
			status: 'open',
			orphaned: false,
			path: FLOW,
			section: 'queues',
			quote: 'retries are unbounded',
			body: 'Cap at 5',
			replacement: 'retries are capped at 5'
		})
		expect(JSON.parse((await run('list_annotations', { status: 'resolved' })).content)).toEqual([])
	})

	it('records proposals in the changeset without writing files', async () => {
		const edit = await run('propose_edit', {
			path: FLOW,
			old_string: 'unbounded',
			new_string: 'capped'
		})
		const file = await run('propose_file', { path: '03-runbook.md', content: '# Runbook\n' })

		expect(edit).toEqual({ content: `Recorded edit 1 to ${FLOW}` })
		expect(file).toEqual({ content: 'Recorded edit 2: new file 03-runbook.md' })
		expect(changeset.edits).toHaveLength(2)
		expect(await run('propose_file', { path: '01-overview.md', content: '# Overview\n' })).toEqual({
			content: 'Recorded edit 3: rewrite of 01-overview.md'
		})
		expect(fs.existsSync(path.join(root, '03-runbook.md'))).toBe(false)
	})

	it('records which annotations an edit resolves', async () => {
		await run('propose_edit', {
			path: FLOW,
			old_string: 'unbounded',
			new_string: 'capped',
			resolves: ['01A', '01B']
		})
		await run('propose_file', {
			path: '03-runbook.md',
			content: '# Runbook\n',
			resolves: ['01B', '01C']
		})

		expect(changeset.resolves).toEqual(['01A', '01B', '01C'])
		expect(changeset.edits[0]).not.toHaveProperty('resolves')
	})

	it.each([
		['read_page', { path: '../secret.md' }, /outside the book/],
		['read_page', { path: 'missing.md' }, /does not exist/],
		['read_asset', { path: '.booksmith/annotations' }, /outside the book|cannot be read/],
		['propose_edit', { path: FLOW, old_string: 'e', new_string: 'x' }, /occurs \d+ times/],
		['propose_file', { path: 'run.js', content: 'x' }, /cannot be written/],
		['no_such_tool', {}, /Unknown tool/]
	])('reports %s failures as errors the model can act on', async (name, input, message) => {
		const result = await run(name, input)

		expect(result.isError).toBe(true)
		expect(result.content).toMatch(message)
		expect(changeset.edits).toEqual([])
	})
})
