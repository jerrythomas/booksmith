/**
 * The EPUB package document (OPF): manifest, spine and navigation sources, with every href
 * resolved to an archive path inside the package (see package.js). Parsed with jsdom as XML,
 * which never fetches external entities.
 */
import { JSDOM } from 'jsdom'
import { resolveHref } from './package.js'

/** Child elements with a local name (namespace prefixes ignored). */
export const childrenNamed = (element, name) =>
	element ? Array.from(element.children).filter((child) => child.localName === name) : []

/** A manifest item with its href resolved to an archive path. */
function manifestItem(item, opfDir) {
	const properties = (item.getAttribute('properties') ?? '').split(/\s+/).filter(Boolean)
	const href = resolveHref(opfDir, item.getAttribute('href') ?? '')
	return {
		id: item.getAttribute('id'),
		href,
		type: item.getAttribute('media-type') ?? '',
		properties
	}
}

/** Manifest items by id. */
const manifestItems = (manifest, opfDir) =>
	new Map(
		childrenNamed(manifest, 'item').map((item) => [
			item.getAttribute('id'),
			manifestItem(item, opfDir)
		])
	)

/** The EPUB 3 navigation document's archive path, if any. */
const navigationHref = (items) =>
	[...items.values()].find((item) => item.properties.includes('nav'))?.href ?? null

const NCX_TYPE = 'application/x-dtbncx+xml'

/** The EPUB 2 NCX's archive path: the spine's toc item, else any NCX in the manifest. */
function ncxHref(items, spineElement) {
	const tocId = spineElement ? spineElement.getAttribute('toc') : null
	const item =
		items.get(tocId) ?? [...items.values()].find((candidate) => candidate.type === NCX_TYPE)
	return item ? item.href : null
}

/**
 * Parses the package document.
 *
 * @param {{ opf: string, opfDir: string }} pkg - Package from readPackage
 * @returns {{ document: Document, items: Map<string, Object>, spine: string[], nav: string|null,
 *   ncx: string|null }} - Manifest items by id (href, type, properties), spine archive paths in
 *   reading order, and the archive paths of the navigation document and NCX, when present
 */
export function parseOpf({ opf, opfDir }) {
	const document = new JSDOM(opf, { contentType: 'application/xml' }).window.document
	const root = document.documentElement
	const [spineElement] = childrenNamed(root, 'spine')
	const items = manifestItems(childrenNamed(root, 'manifest')[0], opfDir)
	const spine = childrenNamed(spineElement, 'itemref')
		.map((ref) => items.get(ref.getAttribute('idref'))?.href)
		.filter(Boolean)
	return { document, items, spine, nav: navigationHref(items), ncx: ncxHref(items, spineElement) }
}
