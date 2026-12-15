import { describe, it, expect, beforeAll } from 'vitest'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

/** The files `npm pack` would publish (the same `files` rules `bun publish` applies). */
function packedFiles() {
	const out = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'ignore']
	})
	return new Set(JSON.parse(out)[0].files.map((file) => file.path))
}

/** Every file under a folder, relative to the package root. */
function filesUnder(folder) {
	return fs
		.readdirSync(folder, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => path.relative('.', path.join(entry.parentPath, entry.name)))
}

describe('published package', () => {
	let packed

	beforeAll(() => {
		packed = packedFiles()
	})

	it('ships every built viewer file the reading site copies, styles included', () => {
		const viewer = filesUnder('src/assets/viewer')

		expect(viewer).toContain('src/assets/viewer/viewer.css')
		expect(viewer.filter((file) => !packed.has(file))).toEqual([])
	})

	it('ships the licence, readme and command', () => {
		expect([...packed]).toEqual(expect.arrayContaining(['LICENSE', 'README.md', 'src/bin.js']))
	})

	it('never ships local secrets or test output', () => {
		const leaked = [...packed].filter((file) =>
			/(^|\/)\.env|^(spec|e2e|coverage|test-results)\//.test(file)
		)

		expect(leaked).toEqual([])
	})
})

describe('package metadata', () => {
	const REPO = 'https://github.com/sensei-hq/booksmith'
	const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))

	it('points npm at the sensei-hq repository: source, issues and home page', () => {
		expect(pkg.repository).toEqual({ type: 'git', url: `git+${REPO}.git` })
		expect(pkg.bugs).toEqual({ url: `${REPO}/issues` })
		expect(pkg.homepage).toBe(`${REPO}#readme`)
	})

	it('names the emaki schema by its sensei-hq address', () => {
		const schema = JSON.parse(fs.readFileSync('src/assets/emaki.schema.json', 'utf8'))

		expect(schema.$id).toBe(`${REPO}/blob/develop/src/assets/emaki.schema.json`)
	})
})
