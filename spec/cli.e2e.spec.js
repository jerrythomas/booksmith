import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { execFile, spawn } from 'child_process'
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

		it('reports a book stylesheet the site cannot use, without failing', async () => {
			const book = path.join(tmp, 'styled')
			fs.mkdirSync(path.join(book, 'assets'), { recursive: true })
			fs.writeFileSync(path.join(book, 'one.md'), '# One\n')
			fs.writeFileSync(path.join(book, 'assets', 'main.css'), 'p { color: red')
			fs.writeFileSync(
				path.join(book, 'book.json'),
				JSON.stringify({ metadata: { title: 'Styled' }, config: { styles: ['assets/main.css'] } })
			)

			const code = await runCLI([
				'node',
				'booksmith',
				'build',
				book,
				'--site',
				path.join(tmp, 'out')
			])

			expect(code).toBe(0)
			expect(warn).toHaveBeenCalledWith(
				expect.stringMatching(/^Warning: skipped assets\/main\.css: .*Unclosed block/)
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
			expect(stderr).toHaveBeenCalledWith(
				'Error: Nothing to build: pass --epub <file> and/or --site <dir>'
			)
		})

		it('builds the reading site, alone or together with the EPUB', async () => {
			const site = path.join(tmp, 'site')
			const epub = path.join(tmp, 'book.epub')

			const code = await runCLI([
				'node',
				'booksmith',
				'build',
				path.join('spec', 'fixtures', 'design-docs'),
				'--site',
				site,
				'--epub',
				epub
			])

			expect(code).toBe(0)
			expect(fs.readFileSync(path.join(site, '01-overview', 'index.html'), 'utf8')).toContain(
				'System Overview'
			)
			expect(fs.statSync(epub).isFile()).toBe(true)
		})
	})

	describe('serve', () => {
		/** Starts `booksmith serve` and resolves once it prints its URL. */
		function serve(args) {
			// a temp folder and blank keys: the result must not depend on a developer's .env
			const child = spawn('node', [path.resolve('src', 'bin.js'), 'serve', ...args], {
				stdio: ['ignore', 'pipe', 'pipe'],
				cwd: tmp,
				env: { ...process.env, MUSE_API_KEY: '', META_API_KEY: '' }
			})
			let output = ''
			const started = new Promise((resolve, reject) => {
				const onData = (chunk) => {
					output += chunk
					const url = output.match(/http:\/\/\S+\//)?.[0]
					if (url) resolve({ url, output: () => output })
				}
				child.stdout.on('data', onData)
				child.stderr.on('data', onData)
				child.once('exit', (code) => reject(new Error(`serve exited with ${code}: ${output}`)))
			})
			return { child, started }
		}

		it('serves a live preview until interrupted', async () => {
			const { child, started } = serve([
				path.resolve('spec', 'fixtures', 'design-docs'),
				'--port',
				'0',
				'--poll'
			])
			const { url, output } = await started

			expect(output()).toContain('Serving Payments Platform at http://127.0.0.1:')
			await expect
				.poll(output)
				.toContain('Chat is off: Set MUSE_API_KEY before running booksmith serve')
			const page = await fetch(new URL('/01-overview/', url))
			expect(page.status).toBe(200)

			const exited = new Promise((resolve) => child.once('exit', resolve))
			child.kill('SIGINT')
			expect(await exited).toBe(0)
		}, 20_000)
	})

	describe('serve annotations', () => {
		it('signs annotations with --author', async () => {
			const folder = path.join(tmp, 'annotated')
			fs.cpSync(path.join('spec', 'fixtures', 'design-docs'), folder, { recursive: true })
			const child = spawn(
				'node',
				[
					path.resolve('src', 'bin.js'),
					'serve',
					folder,
					'--port',
					'0',
					'--poll',
					'--author',
					'Grace Reviewer'
				],
				{ stdio: ['ignore', 'pipe', 'pipe'] }
			)
			try {
				const url = await new Promise((resolve, reject) => {
					let output = ''
					child.stdout.on('data', (chunk) => {
						output += chunk
						const found = output.match(/http:\/\/\S+\//)?.[0]
						if (found) resolve(found)
					})
					child.once('exit', (code) => reject(new Error(`serve exited with ${code}: ${output}`)))
				})
				const response = await fetch(new URL('/_booksmith/api/annotations', url), {
					method: 'POST',
					headers: { Origin: new URL(url).origin, 'Content-Type': 'application/json' },
					body: JSON.stringify({
						target: {
							content: '01-overview',
							heading: null,
							svg: { label: null, source: null, elementId: null, text: 'x' }
						},
						kind: 'note',
						body: 'Signed?'
					})
				})

				expect(response.status).toBe(201)
				expect((await response.json()).author).toBe('Grace Reviewer')
			} finally {
				const exited = new Promise((resolve) => child.once('exit', resolve))
				child.kill('SIGINT')
				await exited
			}
		}, 20_000)
	})

	describe('import', () => {
		const MINIMAL = path.join('spec', 'fixtures', 'extract', 'minimal.epub')

		it('imports an EPUB into a folder the loader reads', async () => {
			const out = path.join(tmp, 'imported')

			const code = await runCLI([
				'node',
				'booksmith',
				'import',
				'--source',
				MINIMAL,
				'--output',
				out
			])

			expect(code).toBe(0)
			expect(fs.existsSync(path.join(out, 'book.json'))).toBe(true)
			expect(stdout).toHaveBeenCalledWith(`Imported Test Book (6 pages) to ${out}`)
		})

		it('refuses a folder that already has files unless --force', async () => {
			const out = path.join(tmp, 'docs')
			fs.mkdirSync(out)
			fs.writeFileSync(path.join(out, 'notes.md'), '# Notes\n')

			expect(
				await runCLI(['node', 'booksmith', 'import', '--source', MINIMAL, '--output', out])
			).toBe(1)
			expect(stderr).toHaveBeenCalledWith(
				`Error: ${out} is not empty; use --force to import into it anyway`
			)
			expect(fs.readdirSync(out)).toEqual(['notes.md'])

			process.exitCode = undefined
			expect(
				await runCLI([
					'node',
					'booksmith',
					'import',
					'--source',
					MINIMAL,
					'--output',
					out,
					'--force'
				])
			).toBe(0)
			expect(fs.readFileSync(path.join(out, 'notes.md'), 'utf8')).toBe('# Notes\n')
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
