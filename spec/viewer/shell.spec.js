import { describe, it, expect, beforeAll } from 'vitest'
import path from 'path'
import { JSDOM } from 'jsdom'

const VIEWER = path.resolve('src', 'assets', 'viewer')

/** Shell props for the design-docs "Architecture" page, as the site builder will pass them. */
const PROPS = {
	site: { title: 'Payments Platform', home: '/' },
	page: { id: '02-architecture/README', title: 'Architecture', route: '/02-architecture/' },
	html: '<h1 id="architecture">Architecture</h1><h2 id="services">Services</h2><p>Small services.</p>',
	nav: [
		{ value: 'README', label: 'Payments Platform', href: '/', expanded: true, children: [] },
		{
			value: '01-overview',
			label: 'System Overview',
			href: '/01-overview/',
			expanded: true,
			children: []
		},
		{
			value: '02-architecture/README',
			label: 'Architecture',
			href: '/02-architecture/',
			expanded: true,
			children: [
				{
					value: '02-architecture/01-data-flow',
					label: 'Data Flow',
					href: '/02-architecture/01-data-flow/',
					expanded: true,
					children: []
				}
			]
		}
	],
	headings: [
		{ depth: 1, id: 'architecture', text: 'Architecture' },
		{ depth: 2, id: 'services', text: 'Services' }
	],
	breadcrumb: [{ title: 'Payments Platform', href: '/' }, { title: 'Architecture' }],
	prev: { title: 'System Overview', href: '/01-overview/' },
	next: { title: 'Data Flow', href: '/02-architecture/01-data-flow/' }
}

describe('page shell (server-rendered, no JavaScript)', () => {
	let doc

	beforeAll(async () => {
		const { renderPage } = await import(path.join(VIEWER, 'server.js'))
		doc = new JSDOM(renderPage(PROPS).body).window.document
	})

	const hrefs = (selector) =>
		Array.from(doc.querySelectorAll(selector)).map((a) => a.getAttribute('href'))

	it('lists every page of the book as a link in the table of contents', () => {
		expect(hrefs('nav[aria-label="Contents"] a')).toEqual([
			'/',
			'/01-overview/',
			'/02-architecture/',
			'/02-architecture/01-data-flow/'
		])
	})

	it('marks the current page in the table of contents', () => {
		const current = doc.querySelector('nav[aria-label="Contents"] a[aria-current="page"]')
		expect(current.getAttribute('href')).toBe('/02-architecture/')
	})

	it("shows the page's outline as links to its sections", () => {
		expect(hrefs('nav[aria-label="On this page"] a')).toEqual(['#services'])
	})

	it('links to the previous and next pages in reading order', () => {
		expect(doc.querySelector('a[rel="prev"]').getAttribute('href')).toBe('/01-overview/')
		expect(doc.querySelector('a[rel="next"]').getAttribute('href')).toBe(
			'/02-architecture/01-data-flow/'
		)
		expect(doc.querySelector('a[rel="next"]').textContent).toContain('Data Flow')
	})

	it('shows a breadcrumb ending at the current page', () => {
		const crumbs = doc.querySelector('nav[aria-label="Breadcrumb"]')
		expect(Array.from(crumbs.querySelectorAll('a')).map((a) => a.getAttribute('href'))).toEqual([
			'/'
		])
		expect(crumbs.textContent).toContain('Architecture')
	})

	it('contains the article', () => {
		expect(doc.querySelector('main article p').textContent).toBe('Small services.')
		expect(doc.querySelector('header').textContent).toContain('Payments Platform')
	})
})

describe('review controls', () => {
	it('appear only in the live preview, never on a static site', async () => {
		const { renderPage } = await import(path.join(VIEWER, 'server.js'))
		const page = (props) => new JSDOM(renderPage(props).body).window.document
		const reviewButton = (doc) =>
			[...doc.querySelectorAll('header button')].find((button) =>
				button.textContent.includes('Review')
			)

		expect(reviewButton(page(PROPS))).toBeUndefined()
		expect(reviewButton(page({ ...PROPS, live: true }))).toBeDefined()
	})
})

describe('page title heading', () => {
	const render = async (props) => {
		const { renderPage } = await import(path.join(VIEWER, 'server.js'))
		return new JSDOM(renderPage(props).body).window.document
	}

	it('shows the page title as the heading of a page that has no h1, outside the article', async () => {
		const doc = await render({
			...PROPS,
			page: { ...PROPS.page, title: 'Chapter One' },
			html: '<p><img src="title.png" alt=""></p><h2 id="later">Later</h2><p>Text.</p>',
			headings: [{ depth: 2, id: 'later', text: 'Later' }]
		})
		const headings = [...doc.querySelectorAll('main h1')]

		expect(headings.map((h1) => h1.textContent.trim())).toEqual(['Chapter One'])
		expect(headings[0].closest('article')).toBeNull()
		expect(
			headings[0].compareDocumentPosition(doc.querySelector('main article')) &
				doc.defaultView.Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy()
	})

	it('adds no heading to a page that has its own h1', async () => {
		const doc = await render(PROPS)

		expect([...doc.querySelectorAll('main h1')].map((h1) => h1.textContent)).toEqual([
			'Architecture'
		])
	})
})

describe('emaki story shell (server-rendered, no JavaScript)', () => {
	let doc

	beforeAll(async () => {
		const { renderPage } = await import(path.join(VIEWER, 'server.js'))
		const props = {
			...PROPS,
			page: { id: 'story', title: 'The Lantern Path', route: '/story/', layout: 'emaki' },
			html: '<section class="emaki-scene" id="dawn"></section><section class="emaki-scene" id="river"></section>',
			scenes: [
				{ id: 'dawn', title: 'Dawn', thumb: '/art/dawn.svg' },
				{ id: 'river', title: 'River', thumb: null }
			]
		}
		doc = new JSDOM(renderPage(props).body).window.document
	})

	it('shows a minimap of the scenes as links, the first one current', () => {
		const minimap = doc.querySelector('nav[aria-label="Scenes"]')
		const links = [...minimap.querySelectorAll('a')]

		expect(links.map((a) => [a.getAttribute('href'), a.textContent.trim()])).toEqual([
			['#dawn', 'Dawn'],
			['#river', 'River']
		])
		expect(links[0].getAttribute('aria-current')).toBe('step')
		expect(links[1].hasAttribute('aria-current')).toBe(false)
		expect(links[0].querySelector('img').getAttribute('src')).toBe('/art/dawn.svg')
		expect(links[1].querySelector('img')).toBeNull()
	})
})
