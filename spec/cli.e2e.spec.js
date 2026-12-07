import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { execFile } from 'child_process'
import { promisify } from 'util'
import fs from 'fs'
import os from 'os'
import path from 'path'
import JSZip from 'jszip'
import { runCLI } from '../src/cli.js'

const MINIMAL = path.join('spec', 'fixtures', 'minimal')
const run = promisify(execFile)

describe('booksmith CLI (end to end)', () => {
	let tmp
	let stderr
	let stdout

	beforeEach(() => {
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-cli-'))
		stderr = vi.spyOn(console, 'error').mockImplementation(() => {})
		stdout = vi.spyOn(console, 'log').mockImplementation(() => {})
		process.exitCode = undefined
	})

	afterEach(() => {
		stderr.mockRestore()
		stdout.mockRestore()
		process.exitCode = undefined
		fs.rmSync(tmp, { recursive: true, force: true })
	})

	it('fails with exit code 1 and an error on stderr when the source is missing', async () => {
		const output = path.join(tmp, 'x.epub')

		const code = await runCLI(['node', 'booksmith', 'export', '-s', 'does-not-exist', '-o', output])

		expect(code).toBe(1)
		expect(process.exitCode).toBe(1)
		expect(stderr).toHaveBeenCalledWith(expect.stringMatching(/^Error: /))
		expect(fs.existsSync(output)).toBe(false)
	})

	it('exports a book folder to the given EPUB file and exits 0', async () => {
		const output = path.join(tmp, 'minimal.epub')

		const code = await runCLI(['node', 'booksmith', 'export', '-s', MINIMAL, '-o', output])

		expect(code).toBe(0)
		expect(process.exitCode).toBeUndefined()
		const zip = await JSZip.loadAsync(fs.readFileSync(output))
		expect(zip.file('style.css')).not.toBeNull()
		expect(zip.file('contents/01-preface.xhtml')).not.toBeNull()
	})

	it('exports a plain Markdown folder that has no book.json', async () => {
		const output = path.join(tmp, 'design-docs.epub')

		const code = await runCLI([
			'node',
			'booksmith',
			'export',
			'-s',
			path.join('spec', 'fixtures', 'design-docs'),
			'-o',
			output
		])

		expect(code).toBe(0)
		const zip = await JSZip.loadAsync(fs.readFileSync(output))
		const opf = await zip.file('content.opf').async('string')
		expect(opf).toContain('<dc:title>Payments Platform</dc:title>')
		expect(zip.file('02-architecture/diagram.svg')).not.toBeNull()
	})

	describe('build', () => {
		let warn

		beforeEach(() => {
			warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
		})

		afterEach(() => {
			warn.mockRestore()
		})

		it('builds an EPUB from a folder and reports warnings without failing', async () => {
			const output = path.join(tmp, 'docs.epub')

			const code = await runCLI([
				'node',
				'booksmith',
				'build',
				path.join('spec', 'fixtures', 'design-docs'),
				'--epub',
				output
			])

			expect(code).toBe(0)
			expect(fs.statSync(output).isFile()).toBe(true)
			expect(warn).toHaveBeenCalledWith(
				'Warning: 01-overview.md links to archive.md, which does not exist'
			)
		})

		it('fails when there is nothing to build', async () => {
			const code = await runCLI([
				'node',
				'booksmith',
				'build',
				path.join('spec', 'fixtures', 'design-docs')
			])

			expect(code).toBe(1)
			expect(stderr).toHaveBeenCalledWith('Error: Nothing to build: pass --epub <file>')
		})
	})

	it('init creates a book.json folder that the loader accepts', async () => {
		const folder = path.join(tmp, 'new-book')

		const code = await runCLI(['node', 'booksmith', 'init', '-f', folder])

		expect(code).toBe(0)
		expect(JSON.parse(fs.readFileSync(path.join(folder, 'book.json'), 'utf8'))).toEqual(
			expect.objectContaining({ metadata: expect.objectContaining({ title: 'Untitled Book' }) })
		)
		expect(fs.existsSync(path.join(folder, 'metadata.json'))).toBe(false)
		expect(await runCLI(['node', 'booksmith', 'validate', '-s', folder])).toBe(1) // no content yet
	})

	it('lists formats in-process without spawning', async () => {
		const code = await runCLI(['node', 'booksmith', 'formats'])

		expect(code).toBe(0)
		expect(stdout).toHaveBeenCalledWith('  Export:', 'epub, site')
	})

	it('the installed bin exits 1 on failure', async () => {
		const bin = path.resolve('src', 'bin.js')

		const failure = await run('node', [bin, 'export', '-s', 'does-not-exist', '-o', 'x.epub'], {
			cwd: tmp
		}).catch((error) => error)

		expect(failure.code).toBe(1)
		expect(failure.stderr).toMatch(/^Error: /m)
	})
})
