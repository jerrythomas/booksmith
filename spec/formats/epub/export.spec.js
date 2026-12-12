import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import JSZip from 'jszip'
import { JSDOM } from 'jsdom'
import { loadBook } from '../../../src/core/io.js'
import { exportEpub } from '../../../src/formats/epub/export.js'

const MINIMAL = path.join('spec', 'fixtures', 'minimal')
const DESIGN_DOCS = path.join('spec', 'fixtures', 'design-docs')

function readEpub(file) {
	return JSZip.loadAsync(fs.readFileSync(file))
}

function parseXml(text) {
	return new JSDOM(text, { contentType: 'application/xml' }).window.document
}

function manifestItems(opf) {
	return Array.from(parseXml(opf).querySelectorAll('manifest > item')).map((item) => ({
		id: item.getAttribute('id'),
		href: item.getAttribute('href'),
		type: item.getAttribute('media-type')
	}))
}

describe('EPUB export', () => {
	let tmp

	beforeEach(() => {
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-export-'))
	})

	afterEach(() => {
		fs.rmSync(tmp, { recursive: true, force: true })
	})

	describe('from the minimal fixture', () => {
		let zip
		let opf
		let output
		let book

		beforeEach(async () => {
			book = await loadBook(MINIMAL)
			output = await exportEpub(book, path.join(tmp, 'min.epub'))
			zip = await readEpub(output)
			opf = await zip.file('content.opf').async('string')
		})

		it('packages Markdown content as XHTML, never as .md', () => {
			const names = Object.keys(zip.files)
			expect(names).toContain('contents/01-preface.xhtml')
			expect(names.filter((name) => name.endsWith('.md'))).toEqual([])
		})

		it('renders the Markdown into a well-formed XHTML document', async () => {
			const xhtml = await zip.file('contents/01-preface.xhtml').async('string')
			const doc = parseXml(xhtml)

			expect(doc.querySelector('parsererror')).toBeNull()
			expect(doc.documentElement.namespaceURI).toBe('http://www.w3.org/1999/xhtml')
			expect(doc.querySelector('body h1').textContent).toBe('Preface')
			const preface = book.contents.find((item) => item.file.endsWith('01-preface.md'))
			expect(doc.querySelector('head title').textContent).toBe(preface.title)
		})

		it('declares XHTML content items with the XHTML media type', () => {
			const preface = manifestItems(opf).find((item) => item.href === 'contents/01-preface.xhtml')
			expect(preface.type).toBe('application/xhtml+xml')
		})

		it('links the navigation document to the XHTML files', async () => {
			const nav = await zip.file('toc.xhtml').async('string')
			expect(nav).toContain('href="contents/03-chapters/03-chapter-1.xhtml"')
			expect(nav).not.toMatch(/href="[^"]+\.md"/)
		})

		it('gives every manifest item a unique, valid XML id', () => {
			const ids = manifestItems(opf).map((item) => item.id)
			expect(new Set(ids).size).toBe(ids.length)
			ids.forEach((id) => expect(id).toMatch(/^[A-Za-z_][\w.-]*$/))
		})

		it('emits exactly one dcterms:modified in CCYY-MM-DDThh:mm:ssZ form', () => {
			const modified = Array.from(parseXml(opf).querySelectorAll('metadata > meta')).filter(
				(meta) =>
					meta.getAttribute('property') === 'dcterms:modified' ||
					meta.getAttribute('name') === 'dcterms:modified'
			)
			expect(modified).toHaveLength(1)
			expect(modified[0].textContent).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)
		})

		it('reads assets from the book source folder, not the cwd', async () => {
			const css = await zip.file('style.css').async('string')
			expect(css).toBe(fs.readFileSync(path.join(MINIMAL, 'style.css'), 'utf8'))
		})

		it('writes exactly the destination file and returns its path', () => {
			expect(output).toBe(path.join(tmp, 'min.epub'))
			expect(fs.statSync(output).isFile()).toBe(true)
		})
	})

	it('creates missing parent folders of the destination', async () => {
		const book = await loadBook(MINIMAL)
		const destination = path.join(tmp, 'a', 'b.epub')

		await exportEpub(book, destination)

		expect(fs.statSync(destination).isFile()).toBe(true)
		expect(fs.readdirSync(path.join(tmp, 'a'))).toEqual(['b.epub'])
	})

	it('declares SVG assets as image/svg+xml', async () => {
		const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'
		const book = {
			metadata: { title: 'Diagrams' },
			contents: [{ file: 'one.md', title: 'One', order: 1, content: '# One' }],
			assets: [{ file: 'images/flow.svg', content: svg }]
		}

		const zip = await readEpub(await exportEpub(book, path.join(tmp, 'svg.epub')))
		const opf = await zip.file('content.opf').async('string')

		expect(manifestItems(opf).find((item) => item.href === 'images/flow.svg').type).toBe(
			'image/svg+xml'
		)
		expect(await zip.file('images/flow.svg').async('string')).toBe(svg)
	})

	it('escapes titles so the navigation document stays well-formed', async () => {
		const book = {
			metadata: { title: 'Tips & <Tricks>' },
			contents: [{ file: 'tips.md', title: 'Tips & <Tricks>', order: 1, content: '# Tips' }],
			assets: []
		}

		const zip = await readEpub(await exportEpub(book, path.join(tmp, 'escape-title.epub')))
		const nav = parseXml(await zip.file('toc.xhtml').async('string'))
		const opf = parseXml(await zip.file('content.opf').async('string'))

		expect(nav.querySelector('parsererror')).toBeNull()
		expect(nav.querySelector('nav li a').textContent).toBe('Tips & <Tricks>')
		expect(opf.querySelector('parsererror')).toBeNull()
	})

	it('refuses to read an asset outside the book source folder', async () => {
		const source = path.join(tmp, 'book')
		fs.mkdirSync(source)
		fs.writeFileSync(path.join(tmp, 'secret.txt'), 'outside')
		const book = {
			source,
			metadata: { title: 'Escape' },
			contents: [{ file: 'one.md', title: 'One', order: 1, content: '# One' }],
			assets: [{ file: '../secret.txt' }]
		}

		await expect(exportEpub(book, path.join(tmp, 'escape.epub'))).rejects.toThrow(
			'outside the book folder'
		)
		expect(fs.existsSync(path.join(tmp, 'escape.epub'))).toBe(false)
	})

	describe('book stylesheets', () => {
		const styled = (config) => ({
			metadata: { title: 'Styled' },
			config,
			contents: [
				{ file: 'one.md', title: 'One', order: 1, content: '# One' },
				{ file: '02-part/01-two.md', title: 'Two', order: 2, content: '# Two' }
			],
			assets: [{ file: 'assets/Styles/main.css', content: 'p { text-indent: 1em }' }]
		})
		const links = async (zip, file) =>
			Array.from(parseXml(await zip.file(file).async('string')).querySelectorAll('head link')).map(
				(link) => [link.getAttribute('rel'), link.getAttribute('href')]
			)

		it('are linked from every page, relative to it', async () => {
			const book = styled({ styles: ['assets/Styles/main.css'] })
			const zip = await readEpub(await exportEpub(book, path.join(tmp, 'styled.epub')))

			expect(await links(zip, 'one.xhtml')).toEqual([['stylesheet', 'assets/Styles/main.css']])
			expect(await links(zip, '02-part/01-two.xhtml')).toEqual([
				['stylesheet', '../assets/Styles/main.css']
			])
		})

		it('skip entries that are not stylesheets of the book', async () => {
			const book = styled({ styles: ['missing.css', '../outside.css', 'one.md'] })
			const zip = await readEpub(await exportEpub(book, path.join(tmp, 'skipped.epub')))

			expect(await links(zip, 'one.xhtml')).toEqual([])
		})

		it('are not linked when none are listed', async () => {
			const zip = await readEpub(await exportEpub(styled(), path.join(tmp, 'plain.epub')))

			expect(await links(zip, 'one.xhtml')).toEqual([])
		})
	})

	it('packages in-memory binary assets byte-for-byte', async () => {
		const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff])
		const book = {
			metadata: { title: 'Binary' },
			contents: [{ file: 'one.md', title: 'One', order: 1, content: '# One' }],
			assets: [{ file: 'images/pixel.png', content: png }]
		}

		const zip = await readEpub(await exportEpub(book, path.join(tmp, 'bin.epub')))

		expect(Buffer.compare(await zip.file('images/pixel.png').async('nodebuffer'), png)).toBe(0)
	})

	describe('from the design-docs fixture (shared renderer)', () => {
		let zip
		let opf

		beforeEach(async () => {
			const book = await loadBook(DESIGN_DOCS)
			zip = await readEpub(await exportEpub(book, path.join(tmp, 'design.epub')))
			opf = await zip.file('content.opf').async('string')
		})

		const xhtml = (file) => zip.file(file).async('string')

		it('builds a nested navigation document from book.nav', async () => {
			const nav = parseXml(await zip.file('toc.xhtml').async('string'))
			const architecture = Array.from(nav.querySelectorAll('nav li')).find((li) =>
				li.querySelector(':scope > a')?.textContent.includes('Architecture')
			)

			expect(architecture.querySelector(':scope > a').getAttribute('href')).toBe(
				'02-architecture/README.xhtml'
			)
			expect(architecture.querySelector(':scope > ol > li > a').getAttribute('href')).toBe(
				'02-architecture/01-data-flow.xhtml'
			)
		})

		it('rewrites links between pages to the packaged XHTML files', async () => {
			expect(await xhtml('README.xhtml')).toContain(
				'href="02-architecture/01-data-flow.xhtml#queues"'
			)
		})

		it('inlines SVG in the SVG namespace and declares it in the manifest', async () => {
			const page = await xhtml('02-architecture/01-data-flow.xhtml')
			const item = manifestItems(opf).find(
				(entry) => entry.href === '02-architecture/01-data-flow.xhtml'
			)

			expect(page).toContain('<svg xmlns="http://www.w3.org/2000/svg"')
			expect(
				parseXml(opf).querySelector(`manifest > item[id="${item.id}"]`).getAttribute('properties')
			).toBe('svg')
		})

		it('turns a broken link into plain text instead of a dangling reference', async () => {
			const page = await xhtml('01-overview.xhtml')

			expect(page).not.toMatch(/href="archive/)
			expect(page).toContain('the archive')
		})
	})

	it('sanitises raw HTML in the Markdown', async () => {
		const book = {
			metadata: { title: 'Unsafe' },
			contents: [
				{
					id: 'one',
					file: 'one.md',
					title: 'One',
					order: 1,
					content: '# One\n\n<script>alert(1)</script><b onclick="x()">b</b>'
				}
			],
			assets: []
		}

		const zip = await readEpub(await exportEpub(book, path.join(tmp, 'unsafe.epub')))
		const page = await zip.file('one.xhtml').async('string')

		expect(page).not.toMatch(/<script|onclick|alert/)
		expect(page).toContain('<b>b</b>')
	})
})
