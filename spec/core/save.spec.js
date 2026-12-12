import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { loadBook, saveBook } from '../../src/core/io.js'
import { runCLI } from '../../src/cli.js'

/** Every file under a folder with its bytes, keyed by relative path. */
function snapshot(root) {
	return Object.fromEntries(
		fs
			.readdirSync(root, { recursive: true, withFileTypes: true })
			.filter((entry) => entry.isFile())
			.map((entry) => {
				// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- test helper over fixture and temp folders
				const file = path.join(entry.parentPath, entry.name)
				return [path.relative(root, file), fs.readFileSync(file).toString('base64')]
			})
			.sort(([a], [b]) => a.localeCompare(b))
	)
}

describe('lossless save', () => {
	let tmp

	beforeEach(() => {
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-save-'))
	})

	afterEach(() => {
		fs.rmSync(tmp, { recursive: true, force: true })
	})

	const copyFixture = (name) => {
		// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- test helper over fixture and temp folders
		const target = path.join(tmp, name)
		// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- test helper over fixture and temp folders
		fs.cpSync(path.join('spec', 'fixtures', name), target, { recursive: true })
		return target
	}

	it.each(['book_with_cover', 'design-docs', 'minimal'])(
		'leaves an unchanged %s folder byte-identical when saved in place',
		async (name) => {
			const folder = copyFixture(name)
			const before = snapshot(folder)

			await saveBook(await loadBook(folder), folder)

			expect(snapshot(folder)).toEqual(before)
		}
	)

	it('changes nothing when clean runs in place on an already clean book', async () => {
		const folder = copyFixture('book_with_cover')
		const before = snapshot(folder)
		const log = vi.spyOn(console, 'log').mockImplementation(() => {})

		const code = await runCLI(['node', 'booksmith', 'clean', '--source', folder])
		log.mockRestore()

		expect(code).toBe(0)
		expect(snapshot(folder)).toEqual(before)
	})

	it('rewrites only the edited page, keeping its own front matter', async () => {
		const folder = copyFixture('design-docs')
		const before = snapshot(folder)
		const book = await loadBook(folder)
		const page = book.contents.find((item) => item.file === '02-architecture/01-data-flow.md')
		page.content = '# Data Flow\n\nRewritten.\n'

		await saveBook(book, folder)

		const after = snapshot(folder)
		const changed = Object.keys(after).filter((file) => after[file] !== before[file])
		expect(changed).toEqual(['02-architecture/01-data-flow.md'])
		expect(fs.readFileSync(path.join(folder, '02-architecture/01-data-flow.md'), 'utf8')).toBe(
			'---\nowner: platform-team\n---\n\n# Data Flow\n\nRewritten.\n'
		)
	})

	it('copies the source assets when saving to another folder', async () => {
		const target = path.join(tmp, 'copy')

		await saveBook(await loadBook(path.join('spec', 'fixtures', 'design-docs')), target)

		expect(fs.readFileSync(path.join(target, '02-architecture/diagram.svg'), 'utf8')).toBe(
			fs.readFileSync(
				path.join('spec', 'fixtures', 'design-docs', '02-architecture/diagram.svg'),
				'utf8'
			)
		)
		expect(fs.existsSync(path.join(target, 'book.json'))).toBe(false)
	})
	it('keeps the rest of book.json when the metadata changes', async () => {
		const folder = copyFixture('book_with_cover')
		const file = path.join(folder, 'book.json')
		const original = JSON.parse(fs.readFileSync(file, 'utf8'))
		fs.writeFileSync(
			file,
			JSON.stringify({ ...original, config: { styles: ['assets/main.css'] } }, null, 2)
		)
		const book = await loadBook(folder)
		book.metadata.title = 'Renamed'

		await saveBook(book, folder)

		const saved = JSON.parse(fs.readFileSync(file, 'utf8'))
		expect(saved.metadata.title).toBe('Renamed')
		expect(saved.config).toEqual({ styles: ['assets/main.css'] })
	})

	it('writes the config of a book that was not loaded from a folder', async () => {
		const target = path.join(tmp, 'imported')
		const book = {
			metadata: { title: 'Imported' },
			config: { styles: ['assets/main.css'] },
			contents: [{ file: 'one.md', content: '# One\n' }],
			assets: []
		}

		await saveBook(book, target)

		expect(JSON.parse(fs.readFileSync(path.join(target, 'book.json'), 'utf8'))).toEqual({
			metadata: { title: 'Imported' },
			config: { styles: ['assets/main.css'] }
		})
	})
})
