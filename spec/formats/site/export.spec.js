import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { JSDOM } from 'jsdom'
import { loadBook } from '../../../src/core/io.js'
import { exportBook } from '../../../src/formats/index.js'
import { loadSearchIndex, search } from '../../../src/search/query.js'

const DESIGN_DOCS = path.join('spec', 'fixtures', 'design-docs')

describe('static site export', () => {
	let dist
	// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- test helper reading the temp output folder
	const read = (file) => fs.readFileSync(path.join(dist, file), 'utf8')
	/** Parses a built page the way a browser with JavaScript disabled sees it. */
	const page = (file) => new JSDOM(read(file)).window.document

	beforeAll(async () => {
		dist = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-site-'))
		await exportBook(await loadBook(DESIGN_DOCS), dist, { format: 'site' })
	})

	afterAll(() => {
		fs.rmSync(dist, { recursive: true, force: true })
	})

	describe('pages', () => {
		it('writes one page per content item at its route', () => {
			for (const file of [
				'index.html',
				'01-overview/index.html',
				'02-architecture/index.html',
				'02-architecture/01-data-flow/index.html'
			]) {
				expect(fs.existsSync(path.join(dist, file)), file).toBe(true)
			}
		})

		it('renders the article through the shared renderer inside the viewer shell', () => {
			const doc = page('02-architecture/01-data-flow/index.html')

			expect(doc.querySelector('main article h2#queues').textContent).toBe('Queues')
			expect(doc.querySelector('main article svg[role="img"]')).not.toBeNull()
			expect(doc.title).toBe('Data Flow · Payments Platform')
		})

		it('uses the root README as the landing page and folder READMEs as folder pages', () => {
			expect(page('index.html').querySelector('main article h1').textContent).toBe(
				'Payments Platform'
			)
			expect(page('02-architecture/index.html').querySelector('main article h1').textContent).toBe(
				'Architecture'
			)
		})
	})

	describe('navigation without JavaScript', () => {
		it('lists every page in the table of contents on every page', () => {
			const links = Array.from(
				page('01-overview/index.html').querySelectorAll('nav[aria-label="Contents"] a')
			).map((a) => a.getAttribute('href'))

			expect(links).toEqual([
				'/',
				'/01-overview/',
				'/02-architecture/',
				'/02-architecture/01-data-flow/'
			])
		})

		it('links previous and next pages in reading order', () => {
			const doc = page('02-architecture/index.html')

			expect(doc.querySelector('a[rel="prev"]').getAttribute('href')).toBe('/01-overview/')
			expect(doc.querySelector('a[rel="next"]').getAttribute('href')).toBe(
				'/02-architecture/01-data-flow/'
			)
		})

		it('shows the breadcrumb through the section', () => {
			const crumbs = page('02-architecture/01-data-flow/index.html').querySelector(
				'nav[aria-label="Breadcrumb"]'
			)
			expect(Array.from(crumbs.querySelectorAll('a')).map((a) => a.getAttribute('href'))).toEqual([
				'/',
				'/02-architecture/'
			])
		})

		it('rewrites links between pages to their routes', () => {
			const links = Array.from(page('index.html').querySelectorAll('main article a')).map((a) =>
				a.getAttribute('href')
			)
			expect(links).toEqual(['/01-overview/', '/02-architecture/01-data-flow/#queues'])
		})
	})

	describe('files', () => {
		it('copies assets at their paths and writes the navigation data', () => {
			expect(read('02-architecture/diagram.svg')).toBe(
				fs.readFileSync(path.join(DESIGN_DOCS, '02-architecture', 'diagram.svg'), 'utf8')
			)
			const nav = JSON.parse(read('_booksmith/nav.json'))
			expect(nav.map((node) => node.title)).toEqual([
				'Payments Platform',
				'System Overview',
				'Architecture'
			])
		})

		it('writes a search index the browser can load and query', () => {
			const index = loadSearchIndex(read('_booksmith/search-index.json'))
			expect(search(index, 'dead letter')[0].route).toBe('/02-architecture/01-data-flow/#queues')
		})

		it('ships the viewer bundle and links it from every page', () => {
			const doc = page('01-overview/index.html')

			const script = doc.querySelector('script[type="module"]').getAttribute('src')

			// versioned by content so browsers never run a stale viewer after an upgrade: the
			// script by its file name (chunks import it by that name), the stylesheet by a query
			expect(script).toMatch(/^\/_booksmith\/viewer-[\w-]+\.js$/)
			expect(fs.existsSync(path.join(dist, script))).toBe(true)
			expect(fs.existsSync(path.join(dist, '_booksmith/viewer.css'))).toBe(true)
			expect(doc.querySelector('link[rel="stylesheet"]').getAttribute('href')).toMatch(
				/^\/_booksmith\/viewer\.css\?v=[0-9a-f]{12}$/
			)
		})

		it('ships the review tools as a separate chunk, loaded only by the live preview', () => {
			const entry = page('01-overview/index.html')
				.querySelector('script[type="module"]')
				.getAttribute('src')
			const viewer = read(entry)
			const chunks = [...viewer.matchAll(/["'`]\.\/(chunks\/[\w.-]+\.js)["'`]/g)].map((m) => m[1])

			// static readers never download the review UI
			expect(viewer).not.toContain('booksmith-annotations')
			expect(chunks.length).toBeGreaterThan(0)
			for (const chunk of chunks) {
				expect(fs.existsSync(path.join(dist, '_booksmith', chunk)), chunk).toBe(true)
			}
			expect(
				chunks.some((chunk) => read(`_booksmith/${chunk}`).includes('booksmith-annotations'))
			).toBe(true)
			// a chunk that imports the viewer must use the very URL the page loaded it from, or the
			// browser runs a second copy of it (and of Svelte)
			const imports = chunks.flatMap((chunk) =>
				[...read(`_booksmith/${chunk}`).matchAll(/\.\.\/(viewer[^"'`]*)/g)].map((m) => m[1])
			)
			expect(imports.length).toBeGreaterThan(0)
			expect(new Set(imports)).toEqual(new Set([path.basename(entry)]))
		})

		it("applies the reader's theme before the page paints", () => {
			const doc = page('01-overview/index.html')
			const script = doc.querySelector('head script[src^="/_booksmith/theme.js"]')

			expect(fs.existsSync(path.join(dist, '_booksmith/theme.js'))).toBe(true)
			// a classic script in <head> blocks rendering until the theme is set; inline scripts are
			// refused by the preview's Content-Security-Policy
			expect(script).not.toBeNull()
			expect(script.hasAttribute('type')).toBe(false)
			expect(script.hasAttribute('defer') || script.hasAttribute('async')).toBe(false)
			expect(script.getAttribute('src')).toMatch(/^\/_booksmith\/theme\.js\?v=[0-9a-f]{12}$/)
		})
	})

	describe('hydration data', () => {
		it('carries the shell props except the article, which the browser reads from the page', () => {
			const data = JSON.parse(
				page('01-overview/index.html').getElementById('booksmith-data').textContent
			)

			expect(data.page).toEqual({
				id: '01-overview',
				title: 'System Overview',
				route: '/01-overview/',
				// the source file, which the chat panel names as the request's scope
				file: '01-overview.md'
			})
			expect(data.html).toBeUndefined()
			expect(data.nav).toHaveLength(3)
		})

		it('cannot be broken out of by page content', async () => {
			const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-site-xss-'))
			try {
				const book = {
					metadata: { title: 'X' },
					contents: [
						{
							id: 'a',
							file: 'a.md',
							title: '</script><script>alert(1)</script>',
							content: '# A'
						}
					],
					nav: [
						{
							id: 'a',
							title: '</script><script>alert(1)</script>',
							path: 'a.md',
							headings: [],
							children: []
						}
					],
					assets: []
				}
				await exportBook(book, tmp, { format: 'site' })
				const doc = new JSDOM(fs.readFileSync(path.join(tmp, 'index.html'), 'utf8')).window.document

				// only booksmith's own scripts: the theme, the hydration data and the viewer
				expect(
					[...doc.querySelectorAll('script')].map(
						(script) => script.id || script.getAttribute('src').split('?')[0]
					)
				).toEqual([
					'/_booksmith/theme.js',
					'booksmith-data',
					expect.stringMatching(/^\/_booksmith\/viewer-[\w-]+\.js$/)
				])
				expect(JSON.parse(doc.getElementById('booksmith-data').textContent).page.title).toBe(
					'</script><script>alert(1)</script>'
				)
			} finally {
				fs.rmSync(tmp, { recursive: true, force: true })
			}
		})
	})

	it('uses the first page as the landing page when there is no root README', async () => {
		const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-site-landing-'))
		try {
			const book = {
				metadata: { title: 'No Readme' },
				contents: [{ id: '01-start', file: '01-start.md', title: 'Start', content: '# Start' }],
				nav: [{ id: '01-start', title: 'Start', path: '01-start.md', headings: [], children: [] }],
				assets: []
			}
			await exportBook(book, tmp, { format: 'site' })

			expect(fs.readFileSync(path.join(tmp, 'index.html'), 'utf8')).toContain(
				'<h1 id="start">Start</h1>'
			)
			expect(fs.existsSync(path.join(tmp, '01-start', 'index.html'))).toBe(true)
		} finally {
			fs.rmSync(tmp, { recursive: true, force: true })
		}
	})
	describe('emaki stories', () => {
		let tmp
		const story = {
			metadata: { title: 'Lantern' },
			contents: [
				{
					id: 'story',
					file: 'story.md',
					title: 'The keeper',
					layout: 'emaki',
					content:
						'# The keeper\n\n:::scene{#dawn bg=art/dawn.svg width=2}\n## Dawn\n:::\n\n:::scene{#river}\nRiver.\n:::'
				}
			],
			nav: [{ id: 'story', title: 'The keeper', path: 'story.md', headings: [], children: [] }],
			assets: [{ file: 'art/dawn.svg', content: '<svg viewBox="0 0 10 10"><circle r="4"/></svg>' }]
		}
		const built = (file) => new JSDOM(fs.readFileSync(path.join(tmp, file), 'utf8')).window.document

		beforeAll(async () => {
			tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-site-emaki-'))
			await exportBook(story, tmp, { format: 'site' })
		})
		afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }))

		it('lay the scenes out on a horizontal track that spans the page', () => {
			const doc = built('index.html')

			expect(doc.querySelector('[data-booksmith-shell]').dataset.layout).toBe('emaki')
			expect(doc.querySelector('main article').classList.contains('emaki-track')).toBe(true)
			expect([...doc.querySelectorAll('article > .emaki-scene')].map((scene) => scene.id)).toEqual([
				'dawn',
				'river'
			])
			// the contents and outline columns give their width to the track
			expect(doc.querySelector('.layout-contents')).toBeNull()
			expect(doc.querySelector('.layout-outline')).toBeNull()
		})

		it('pass the layout and scene list to the browser and serve the background file', () => {
			const data = JSON.parse(built('index.html').getElementById('booksmith-data').textContent)

			expect(data.page.layout).toBe('emaki')
			expect(data.scenes).toEqual([
				{ id: 'dawn', title: 'Dawn', thumb: '/art/dawn.svg' },
				{ id: 'river', title: 'river', thumb: null }
			])
			expect(fs.existsSync(path.join(tmp, 'art/dawn.svg'))).toBe(true)
		})

		it('size each scene in multiples of the track width', () => {
			const css = fs.readFileSync(path.join(tmp, '_booksmith/viewer.css'), 'utf8')

			expect(built('index.html').getElementById('dawn').getAttribute('style')).toBe('--width:2')
			expect(css).toMatch(/\.emaki-scene\s*\{[^}]*calc\(var\(--width,\s*1\)\s*\*\s*100cqw\)/)
		})

		it('lay out a JSON story the same way', async () => {
			const out = path.join(tmp, 'json')
			await exportBook(await loadBook(path.join('spec', 'fixtures', 'emaki-json')), out, {
				format: 'site'
			})
			const doc = new JSDOM(fs.readFileSync(path.join(out, 'index.html'), 'utf8')).window.document
			const data = JSON.parse(doc.getElementById('booksmith-data').textContent)

			expect(doc.querySelector('[data-booksmith-shell]').dataset.layout).toBe('emaki')
			expect(data.scenes.map((scene) => scene.id)).toEqual(['dawn', 'river', 'castle'])
		})

		it('leave ordinary pages in the three-column layout', () => {
			expect(page('index.html').querySelector('[data-booksmith-shell]').dataset.layout).toBe(
				undefined
			)
			expect(page('index.html').querySelector('.layout-contents')).not.toBeNull()
		})
	})
	describe('book stylesheets', () => {
		let tmp
		const styled = (config, css = 'body { font-family: "Book Serif" } p { text-indent: 1em }') => ({
			metadata: { title: 'Styled' },
			config,
			contents: [{ id: '01-start', file: '01-start.md', title: 'Start', content: '# Start' }],
			nav: [{ id: '01-start', title: 'Start', path: '01-start.md', headings: [], children: [] }],
			assets: [{ file: 'assets/Styles/main.css', content: css }]
		})
		const built = (file) => new JSDOM(fs.readFileSync(path.join(tmp, file), 'utf8')).window.document
		const stylesheets = (doc) =>
			Array.from(doc.querySelectorAll('link[rel="stylesheet"]')).map((link) =>
				link.getAttribute('href').replace(/\?v=[0-9a-f]{12}$/, '?v=')
			)

		beforeAll(() => {
			tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-site-styles-'))
		})
		afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }))

		it('are confined to the article and linked after the viewer styles', async () => {
			await exportBook(styled({ styles: ['assets/Styles/main.css'] }), tmp, { format: 'site' })
			const doc = built('01-start/index.html')

			expect(stylesheets(doc)).toEqual(['/_booksmith/viewer.css?v=', '/_booksmith/book.css?v='])
			expect(fs.readFileSync(path.join(tmp, '_booksmith/book.css'), 'utf8')).toMatch(
				/\.booksmith-book \{ font-family: "Book Serif" \}\s*\.booksmith-book p \{ text-indent: 1em \}/
			)
			expect(doc.querySelector('main article').classList.contains('booksmith-book')).toBe(true)
		})

		it('are left out when none are listed', async () => {
			const plain = path.join(tmp, 'plain')
			await exportBook(styled(undefined), plain, { format: 'site' })

			expect(
				stylesheets(new JSDOM(fs.readFileSync(path.join(plain, 'index.html'))).window.document)
			).toEqual(['/_booksmith/viewer.css?v='])
			expect(fs.existsSync(path.join(plain, '_booksmith/book.css'))).toBe(false)
		})

		it('skip a stylesheet that cannot be parsed, with a warning', async () => {
			const broken = path.join(tmp, 'broken')
			const warnings = []
			await exportBook(styled({ styles: ['assets/Styles/main.css'] }, 'p { color: red'), broken, {
				format: 'site',
				onWarning: (message) => warnings.push(message)
			})

			expect(warnings).toEqual([
				expect.stringMatching(/^skipped assets\/Styles\/main\.css: .*Unclosed block/)
			])
			expect(fs.existsSync(path.join(broken, '_booksmith/book.css'))).toBe(false)
		})
	})
})
