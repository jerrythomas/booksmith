import { describe, it, expect } from 'vitest'
import { readPackage, resolveHref } from '../../../src/formats/epub/package.js'
import { buildEpub, page, SCENARIOS } from '../../helpers/epub.js'

describe('reading an EPUB package', () => {
	it.each(Object.keys(SCENARIOS))('reads the %s fixture', (name) => {
		const pkg = readPackage(SCENARIOS[name]())

		expect(pkg.opfPath).toBe('OEBPS/content.opf')
		expect(pkg.opfDir).toBe('OEBPS')
		expect(pkg.opf).toContain('<package')
		expect([...pkg.files.keys()]).toContain('OEBPS/content.opf')
	})

	it('reads the existing minimal.epub fixture', () => {
		const pkg = readPackage('spec/fixtures/extract/minimal.epub')

		expect(pkg.opfPath).toBe('content.opf')
		expect(pkg.opfDir).toBe('')
		expect(pkg.files.get('contents/03-chapters/01-chapter-1.xhtml').toString()).toContain(
			'<h1>Chapter 1</h1>'
		)
	})

	it('explains what is wrong with a file that is not an EPUB', () => {
		const file = buildEpub({ files: { 'a.xhtml': page('A', '') }, spine: ['a.xhtml'] })
		expect(() => readPackage('spec/fixtures/sample.md')).toThrow(/not an EPUB|Invalid|zip/i)
		expect(() => readPackage(file, { limits: { entries: 2 } })).toThrow(
			'book.epub has more than 2 files; it is too large to import'
		)
	})
})

describe('an untrusted archive', () => {
	it('refuses entries whose names leave the package', () => {
		const file = buildEpub({
			files: { 'a.xhtml': page('A', '<p>a</p>') },
			spine: ['a.xhtml'],
			raw: { '../../evil.sh': 'rm -rf /' }
		})

		expect(() => readPackage(file)).toThrow('Unsafe file name in EPUB: ../../evil.sh')
	})

	it('refuses archives that expand beyond the size limits, before reading them', () => {
		const file = buildEpub({
			files: { 'a.xhtml': page('A', `<p>${'x'.repeat(5000)}</p>`) },
			spine: ['a.xhtml']
		})

		expect(() => readPackage(file, { limits: { total: 1000 } })).toThrow(
			'book.epub expands to more than 1000 bytes; it is too large to import'
		)
		expect(() => readPackage(file, { limits: { entry: 1000 } })).toThrow(
			/OEBPS\/a.xhtml is larger than 1000 bytes/
		)
	})

	it.each([
		['text/ch1.xhtml', 'OEBPS', 'OEBPS/text/ch1.xhtml'],
		['../images/a.png', 'OEBPS/text', 'OEBPS/images/a.png'],
		['ch1.xhtml#s2', 'OEBPS', 'OEBPS/ch1.xhtml'],
		['my%20chapter.xhtml', 'OEBPS', 'OEBPS/my chapter.xhtml'],
		// reserved characters escaped in links (decodeURI would leave them encoded)
		['Tome_10%2c_split_071.html#filepos1', 'OEBPS', 'OEBPS/Tome_10,_split_071.html'],
		['Asimov%20%26%20Greenberg%20%28ed%29.html', '', 'Asimov & Greenberg (ed).html'],
		['ch1.xhtml', '', 'ch1.xhtml']
	])('resolves %s from %s', (href, base, expected) => {
		expect(resolveHref(base, href)).toBe(expected)
	})

	it.each(['../../evil.xhtml', '/etc/passwd', 'C:\\\\Windows\\\\x', 'a/../../../b'])(
		'refuses the escaping href %s',
		(href) => {
			expect(() => resolveHref('OEBPS', href)).toThrow(`Unsafe href in EPUB: ${href}`)
		}
	)
})
