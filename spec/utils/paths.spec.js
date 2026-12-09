import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { resolveInRoot } from '../../src/utils/paths.js'

describe('resolveInRoot', () => {
	let root
	let outside

	beforeEach(() => {
		root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-root-')))
		outside = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-outside-')))
		fs.mkdirSync(path.join(root, 'chapters'))
		fs.writeFileSync(path.join(root, 'chapters', 'one.md'), '# One')
		fs.writeFileSync(path.join(outside, 'secret.md'), 'secret')
		fs.symlinkSync(outside, path.join(root, 'escape'))
		fs.symlinkSync(path.join(outside, 'secret.md'), path.join(root, 'linked.md'))
	})

	afterEach(() => {
		fs.rmSync(root, { recursive: true, force: true })
		fs.rmSync(outside, { recursive: true, force: true })
	})

	it('resolves existing and new files inside the book', () => {
		expect(resolveInRoot(root, 'chapters/one.md')).toBe(path.join(root, 'chapters', 'one.md'))
		expect(resolveInRoot(root, 'chapters/two.md', { write: true })).toBe(
			path.join(root, 'chapters', 'two.md')
		)
		expect(resolveInRoot(root, 'new/deeper/page.md', { write: true })).toBe(
			path.join(root, 'new', 'deeper', 'page.md')
		)
	})

	it.each([
		['a parent escape', '../secret.md'],
		['a hidden parent escape', 'chapters/../../secret.md'],
		['an absolute path', '/etc/passwd'],
		['a Windows drive path', 'C:\\\\Windows\\\\win.ini'],
		['a symlinked folder out of the book', 'escape/secret.md'],
		['a symlinked file out of the book', 'linked.md'],
		['a new file under a symlinked folder', 'escape/new.md'],
		['an empty path', ''],
		['a NUL byte', 'chapters/one.md\0.svg']
	])('rejects %s', (_name, file) => {
		expect(() => resolveInRoot(root, file)).toThrow(/outside the book|Invalid path/)
		expect(() => resolveInRoot(root, file, { write: true })).toThrow(
			/outside the book|Invalid path|cannot be written/
		)
	})

	it.each([
		['booksmith data', '.booksmith/annotations/x.jsonl'],
		['git internals', '.git/config'],
		['a script', 'chapters/run.js'],
		['HTML', 'chapters/page.html'],
		['a JSON file other than book.json', 'data.json']
	])('refuses to write %s', (_name, file) => {
		expect(() => resolveInRoot(root, file, { write: true })).toThrow(/cannot be written/)
	})

	it.each([
		'page.md',
		'diagram.svg',
		'book.json',
		'images/photo.png',
		'images/photo.jpg',
		'img/a.webp'
	])('allows writing %s', (file) => {
		expect(resolveInRoot(root, file, { write: true })).toBe(path.join(root, file))
	})
})
