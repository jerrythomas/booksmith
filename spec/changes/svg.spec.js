import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { unsafeSvg } from '../../src/changes/svg.js'
import { createChangeset, proposeEdit, proposeFile } from '../../src/changes/changeset.js'
import { saveChangeset } from '../../src/changes/apply.js'

const SVG = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">${body}</svg>`

describe('unsafe SVG', () => {
	it.each([
		['a script', '<script>alert(1)</script>', 'a <script> element'],
		['an event handler', '<rect onclick="x()"/>', 'an onclick attribute'],
		['an uppercase handler', '<rect ONLOAD="x()"/>', 'an onload attribute'],
		['a javascript: link', '<a href="javascript:x()"><text>t</text></a>', 'a javascript: link'],
		[
			'an xlink javascript: link',
			'<a xlink:href=" JavaScript:x()"><text>t</text></a>',
			'a javascript: link'
		],
		['embedded HTML', '<foreignObject><div>x</div></foreignObject>', 'a <foreignObject> element'],
		['an iframe', '<iframe src="https://evil.example"></iframe>', 'a <iframe> element'],
		[
			'an HTML data link',
			'<a href="data:text/html,<script>x()</script>"><text>t</text></a>',
			'a data:text/html link'
		]
	])('finds %s', (_name, body, reason) => {
		expect(unsafeSvg(SVG(body))).toContain(reason)
	})

	it('accepts plain diagrams, including styles, gradients and internal links', () => {
		const diagram = SVG(
			'<defs><linearGradient id="g"><stop offset="0"/></linearGradient></defs><style>.a{fill:red}</style>' +
				'<rect class="a" fill="url(#g)"/><a href="#part"><text>Gateway</text></a><use href="#g"/>'
		)

		expect(unsafeSvg(diagram)).toEqual([])
	})
})

describe('unsafe SVG in changesets', () => {
	let root
	const DIAGRAM = '02-architecture/diagram.svg'

	beforeEach(() => {
		root = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-svg-'))
		fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), root, { recursive: true })
	})

	afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

	it('refuses an unsafe new diagram, telling the model what to remove', () => {
		const changeset = createChangeset()

		expect(() =>
			proposeFile(changeset, root, { path: 'flow.svg', content: SVG('<script>x()</script>') })
		).toThrow(
			'flow.svg would contain a <script> element; SVG diagrams may not have scripts, event handlers or embedded documents'
		)
		expect(changeset.edits).toEqual([])
	})

	it('refuses an edit that makes a diagram unsafe', () => {
		const changeset = createChangeset()

		expect(() =>
			proposeEdit(changeset, root, {
				path: DIAGRAM,
				old_string: '<rect x="10"',
				new_string: '<rect onclick="x()" x="10"'
			})
		).toThrow(/would contain an onclick attribute/)
	})

	it('never saves an unsafe diagram, however it got into the draft', () => {
		const original = fs.readFileSync(path.join(root, DIAGRAM), 'utf8')
		const changeset = createChangeset()
		proposeEdit(changeset, root, {
			path: DIAGRAM,
			old_string: 'Gateway',
			new_string: 'API Gateway'
		})
		changeset.edits.push({
			id: 2,
			path: DIAGRAM,
			op: 'write',
			content: SVG('<script>x()</script>'),
			accepted: null
		})

		expect(() => saveChangeset(changeset, root)).toThrow(/would contain a <script> element/)
		expect(fs.readFileSync(path.join(root, DIAGRAM), 'utf8')).toBe(original)
	})

	it('saves a safe diagram edit byte for byte', () => {
		const changeset = createChangeset()
		proposeEdit(changeset, root, {
			path: DIAGRAM,
			old_string: '>Gateway<',
			new_string: '>API Gateway<'
		})
		const expected = fs
			.readFileSync(path.join(root, DIAGRAM), 'utf8')
			.replace('>Gateway<', '>API Gateway<')

		saveChangeset(changeset, root)

		expect(fs.readFileSync(path.join(root, DIAGRAM), 'utf8')).toBe(expected)
	})
})
