import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { JSDOM } from 'jsdom'
import { createRenderer } from '../../src/render/pipeline.js'

const DIAGRAM = '```mermaid\ngraph LR\n  Gateway --> Ledger\n```'

/**
 * A stand-in for the Mermaid CLI with the same contract: `-i input.mmd -o output.svg -c config`.
 * It writes an SVG that echoes the diagram source, with a style block and a script to sanitise.
 */
const STUB = `
const fs = require('fs')
const arg = (flag) => process.argv[process.argv.indexOf(flag) + 1]
const source = fs.readFileSync(arg('-i'), 'utf8')
const config = JSON.parse(fs.readFileSync(arg('-c'), 'utf8'))
fs.writeFileSync(arg('-o'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">' +
	'<style>.node{fill:#eef}</style><script>alert(1)</script>' +
	'<text class="node">' + source.trim() + '</text>' +
	'<desc>htmlLabels=' + config.flowchart.htmlLabels + '</desc></svg>')
`

const page = (file, content) => ({ id: file.replace(/\.md$/, ''), file, content })
const dom = (html) => new JSDOM(html).window.document

describe('mermaid diagrams', () => {
	let tmp
	let command

	beforeAll(() => {
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-mermaid-'))
		const stub = path.join(tmp, 'mmdc-stub.cjs')
		// The stub's <script> is the payload proving generated SVG is sanitised; it goes to a temp file.
		// nosemgrep: javascript.lang.security.audit.unknown-value-with-script-tag.unknown-value-with-script-tag
		fs.writeFileSync(stub, STUB)
		command = [process.execPath, stub]
	})

	afterAll(() => {
		fs.rmSync(tmp, { recursive: true, force: true })
	})

	describe('when the Mermaid CLI is available', () => {
		it('replaces the code block with an image of the generated diagram', () => {
			const item = page('a.md', DIAGRAM)
			const result = createRenderer({
				target: 'site',
				book: { contents: [item] },
				mermaid: { command }
			}).render(item)
			const img = dom(result.html).querySelector('figure.mermaid img')

			expect(result.generated).toHaveLength(1)
			expect(img.getAttribute('src')).toBe(`/${result.generated[0].file}`)
			expect(result.generated[0].file).toMatch(/^_diagrams\/[0-9a-f]{12}\.svg$/)
			expect(result.html).not.toContain('language-mermaid')
		})

		it('sanitises the generated SVG but keeps its styles and text labels', () => {
			const item = page('a.md', DIAGRAM)
			const [svg] = createRenderer({
				target: 'site',
				book: { contents: [item] },
				mermaid: { command }
			}).render(item).generated

			const xml = new JSDOM(svg.content, { contentType: 'image/svg+xml' }).window.document

			expect(xml.querySelector('parsererror')).toBeNull()
			expect(xml.querySelector('text').textContent).toContain('Gateway --> Ledger')
			expect(svg.content).toContain('<style>')
			expect(svg.content).not.toContain('<script')
			expect(svg.content).toContain('htmlLabels=false')
		})

		it('names diagrams by content, so identical source gives the same file', () => {
			const renderer = createRenderer({
				target: 'site',
				book: { contents: [] },
				mermaid: { command }
			})
			const first = renderer.render(page('a.md', DIAGRAM)).generated[0].file
			const second = renderer.render(page('b.md', DIAGRAM)).generated[0].file

			expect(second).toBe(first)
		})

		it('uses a path relative to the page in the EPUB', () => {
			const item = page('guide/a.md', DIAGRAM)
			const result = createRenderer({
				target: 'epub',
				book: { contents: [item] },
				mermaid: { command }
			}).render(item)

			expect(result.html).toContain(`src="../${result.generated[0].file}"`)
		})
	})

	describe('when the Mermaid CLI fails', () => {
		it('leaves the diagram as code and warns with the reason instead of failing the render', () => {
			const failing = path.join(tmp, 'mmdc-failing.cjs')
			fs.writeFileSync(
				failing,
				"process.stderr.write('\\nError: Could not find Chrome (ver. 131).\\nmore detail\\n'); process.exit(1)"
			)
			const item = page('a.md', DIAGRAM)

			const result = createRenderer({
				target: 'site',
				book: { contents: [item] },
				mermaid: { command: [process.execPath, failing] }
			}).render(item)

			expect(result.html).toContain('language-mermaid')
			expect(result.generated).toEqual([])
			expect(result.warnings).toEqual([
				{
					type: 'render',
					from: 'a',
					message:
						'Mermaid CLI failed (Error: Could not find Chrome (ver. 131).); diagram left as code'
				}
			])
		})
	})

	describe('when the Mermaid CLI is not available', () => {
		it('leaves the diagram as a code block and warns once per page', () => {
			const item = page('a.md', `${DIAGRAM}\n\n${DIAGRAM}`)
			const result = createRenderer({
				target: 'site',
				book: { contents: [item] },
				mermaid: { command: null }
			}).render(item)

			expect(result.html).toContain('language-mermaid')
			expect(result.generated).toEqual([])
			expect(result.warnings).toEqual([
				{
					type: 'render',
					from: 'a',
					message: 'Mermaid CLI (mmdc) not found; diagrams left as code'
				}
			])
		})
	})
})
