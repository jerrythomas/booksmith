/**
 * EPUB Navigation Parser
 *
 * This module handles parsing of EPUB navigation structures from both
 * EPUB3 (nav.xhtml) and EPUB2 (toc.ncx) formats.
 */

import { JSDOM } from 'jsdom'
import path from 'path'
import { resolveHref, folderOf } from './package.js'
import { humanise } from '../../utils.js'

/**
 * Standard TOC structure returned by all parsing functions
 *
 * @typedef {Object} TocStructure
 * @property {Array<Object>} entries - TOC entries
 */

/**
 * TOC entry with hierarchical structure
 *
 * @typedef {Object} TocEntry
 * @property {string} title - Entry title
 * @property {string} href - Link to content
 * @property {number} level - Nesting level
 * @property {Array<TocEntry>} children - Child entries
 */

/**
 * Finds a file by predicate function
 *
 * @param {Array<Object>} files - All files from the EPUB
 * @param {Function} predicate - Function to test each file
 * @returns {Object|null} - Matching file or null
 */
function findFileByPredicate(files, predicate) {
	return files.find((file) => file && predicate(file))
}

/**
 * Resolves path relative to OPF directory
 *
 * @param {string} href - File href
 * @param {string} opfDir - Directory containing the OPF file
 * @returns {string} - Resolved path
 */
function resolvePath(href, opfDir) {
	return opfDir ? `${opfDir}/${href}` : href
}

/**
 * Creates a result object for a navigation file
 *
 * @param {string} type - Type of navigation file ('epub3' or 'epub2')
 * @param {Object} file - File object
 * @returns {Object} - Navigation file result
 */
function createNavigationResult(type, file) {
	return {
		type,
		file,
		path: file.path
	}
}

/**
 * Navigation file pattern definitions
 */
const NAV_PATTERNS = [
	{
		type: 'epub3',
		manifestPredicate: (item) =>
			item.properties && Array.isArray(item.properties) && item.properties.includes('nav'),
		filePredicate: (file) =>
			file.path.endsWith('nav.xhtml') ||
			file.path.endsWith('nav.html') ||
			file.path.includes('navigation')
	},
	{
		type: 'epub2',
		manifestPredicate: (item) =>
			item['media-type'] === 'application/x-dtbncx+xml' ||
			(item.href && item.href.endsWith('.ncx')),
		filePredicate: (file) => file.path.endsWith('.ncx') || file.path.includes('toc.ncx')
	}
]

/**
 * Finds an item in the manifest based on a predicate function
 *
 * @param {Array<Object>} manifest - Manifest items from OPF
 * @param {Function} predicate - Function to test each item
 * @returns {Object|null} - Navigation item or null
 */
function findInManifest(manifest, predicate) {
	return manifest.find(predicate)
}

/**
 * Tries to find navigation file using manifest entries
 *
 * @param {Array<Object>} files - All files from the EPUB
 * @param {Array<Object>} manifest - Manifest items from OPF
 * @param {string} opfDir - Directory containing the OPF file
 * @param {Object} pattern - Navigation pattern definition
 * @returns {Object|null} - Navigation file info or null
 */
function findNavFromManifest(files, manifest, opfDir, pattern) {
	const item = findInManifest(manifest, pattern.manifestPredicate)
	if (!item || !item.href) return null

	const path = resolvePath(item.href, opfDir)
	const file = files.find((f) => f.path === path)
	return file ? createNavigationResult(pattern.type, file) : null
}

/**
 * Locates the navigation file in an EPUB package
 *
 * @param {Array<Object>} files - All files from the EPUB
 * @param {Array<Object>} manifest - Manifest items from OPF
 * @param {string} opfDir - Directory containing the OPF file
 * @returns {Object|null} - Navigation file info or null if not found
 */
export function findNavigationFile(files, manifest, opfDir) {
	// Handle edge cases
	if (!files || !manifest || !Array.isArray(files) || !Array.isArray(manifest)) {
		return null
	}

	// Try each navigation pattern in order
	for (const pattern of NAV_PATTERNS) {
		// First try to find in manifest
		const navFromManifest = findNavFromManifest(files, manifest, opfDir, pattern)
		if (navFromManifest) return navFromManifest

		// Then try direct file search
		const matchedFile = findFileByPredicate(files, pattern.filePredicate)
		if (matchedFile) return createNavigationResult(pattern.type, matchedFile)
	}

	return null
}

/**
 * Parses HTML content into a DOM document
 *
 * @param {string} htmlContent - HTML content to parse
 * @returns {Document} - DOM document
 */
function parseHtml(htmlContent) {
	return new JSDOM(htmlContent, { contentType: 'application/xhtml+xml' }).window.document
}

/**
 * Finds the TOC navigation element in the document
 *
 * @param {Document} document - DOM document
 * @returns {Element|null} - TOC navigation element or null
 */
function findTocNavElement(document) {
	return (
		document.querySelector('nav[epub\\:type="toc"], nav[*|type="toc"]') ||
		document.querySelector('nav#toc') ||
		document.querySelector('nav')
	)
}

/**
 * Finds the main list element (ol/ul) in the navigation element
 *
 * @param {Element} navElement - Navigation element
 * @returns {Element|null} - List element or null
 */
function findMainList(navElement) {
	return navElement.querySelector('ol, ul')
}

/**
 * Extracts link information from a list item
 *
 * @param {Element} listItem - List item element
 * @param {number} index - Index of the list item
 * @returns {Object|null} - Link information or null if no link found
 */
function extractLinkInfo(listItem, index) {
	const link = listItem.querySelector('a')
	if (!link) return null

	return {
		title: link.textContent?.trim() || `Section ${index + 1}`,
		href: link.getAttribute('href') || ''
	}
}

/**
 * Finds nested list in a list item
 *
 * @param {Element} listItem - List item element
 * @returns {Element|null} - Nested list element or null
 */
function findNestedList(listItem) {
	return listItem.querySelector('ol, ul')
}

/**
 * Creates a TOC entry object
 *
 * @param {string} title - Entry title
 * @param {string} href - Entry href
 * @param {number} level - Nesting level
 * @returns {Object} - TOC entry
 */
function createTocEntry(title, href, level) {
	return {
		title,
		href,
		level,
		children: []
	}
}

/**
 * Recursively parses a navigation list (ol/ul)
 *
 * @param {Element} listElement - The list element to parse
 * @param {number} level - Current nesting level
 * @returns {Array<Object>} - Array of TOC entries
 */
function parseNavList(listElement, level) {
	const entries = []

	const listItems = listElement.querySelectorAll(':scope > li')

	listItems.forEach((li, index) => {
		const linkInfo = extractLinkInfo(li, index)
		if (!linkInfo) return

		const entry = createTocEntry(linkInfo.title, linkInfo.href, level)

		// Look for nested lists
		const nestedList = findNestedList(li)
		if (nestedList) {
			entry.children = parseNavList(nestedList, level + 1)
		}

		entries.push(entry)
	})

	return entries
}

/**
 * Parses an EPUB3 navigation document (nav.xhtml) into a hierarchical TOC.
 * Returns an empty array when the document is malformed or has no TOC list.
 *
 * @param {string} navContent - Content of the navigation document
 * @returns {Array<Object>} - Hierarchical TOC structure
 */
export function parseNavDocument(navContent) {
	try {
		const tocNav = findTocNavElement(parseHtml(navContent))
		const mainList = tocNav ? findMainList(tocNav) : null
		return mainList ? parseNavList(mainList, 1) : []
	} catch {
		return []
	}
}

/**
 * Parses XML content into a DOM document
 *
 * @param {string} xmlContent - XML content to parse
 * @returns {Document} - DOM document
 */
function parseXml(xmlContent) {
	return new JSDOM(xmlContent, { contentType: 'application/xml' }).window.document
}

/**
 * Returns the direct children of an element with the given local name
 *
 * @param {Element} element - Parent element
 * @param {string} name - Local name to match
 * @returns {Element[]} - Matching child elements
 */
function childrenNamed(element, name) {
	return Array.from(element.children).filter((child) => child.localName === name)
}

/**
 * Reads a navPoint's label, falling back to "Section <id>" when it has none
 *
 * @param {Element} navPoint - navPoint element
 * @returns {string} - Entry title
 */
function navPointTitle(navPoint) {
	const [label] = childrenNamed(navPoint, 'navLabel')
	const [text] = label ? childrenNamed(label, 'text') : []
	return text ? text.textContent.trim() : `Section ${navPoint.getAttribute('id') ?? ''}`
}

/**
 * Parses a single navPoint element from NCX
 *
 * @param {Element} navPoint - navPoint element
 * @param {number} level - Current nesting level
 * @returns {Object} - TOC entry
 */
function parseNavPoint(navPoint, level) {
	const [content] = childrenNamed(navPoint, 'content')

	return {
		title: navPointTitle(navPoint),
		href: content?.getAttribute('src') ?? '',
		level,
		children: childrenNamed(navPoint, 'navPoint').map((child) => parseNavPoint(child, level + 1))
	}
}

/**
 * Parses an EPUB2 NCX document (toc.ncx) into a hierarchical TOC.
 * Returns an empty array when the document is malformed or has no navMap.
 *
 * @param {string} ncxContent - Content of the NCX document
 * @returns {Array<Object>} - Hierarchical TOC structure
 */
export function parseNcxDocument(ncxContent) {
	try {
		const navMap = parseXml(ncxContent).querySelector('navMap')
		if (!navMap) return []
		return childrenNamed(navMap, 'navPoint').map((navPoint) => parseNavPoint(navPoint, 1))
	} catch {
		return []
	}
}

/** A TOC tree with hrefs resolved from `base` to archive paths (fragments kept). */
function resolveEntries(entries, base, level = 1) {
	return entries.map((entry) => {
		const [, fragment] = String(entry.href ?? '').split('#')
		const href = resolveHref(base, entry.href ?? '') + (fragment ? `#${fragment}` : '')
		return {
			title: entry.title,
			href,
			level,
			children: resolveEntries(entry.children ?? [], base, level + 1)
		}
	})
}

/** A page's title for the spine fallback: its first heading, else its <title>, else its name. */
function pageTitle(pkg, href) {
	const html = pkg.files.get(href)?.toString('utf8') ?? ''
	const document = new JSDOM(html, { contentType: 'application/xhtml+xml' }).window.document
	const text = (selector) => document.querySelector(selector)?.textContent.trim()
	const name = humanise(path.posix.basename(href).replace(/\.[^.]+$/, ''))
	return [text('h1, h2, h3, h4, h5, h6'), text('title')].find(Boolean) ?? name
}

/** Reads a navigation file's TOC with one of the parsers, resolving its hrefs. */
function fromNavigationFile(pkg, file, parse) {
	if (!file || !pkg.files.has(file)) return []
	return resolveEntries(parse(pkg.files.get(file).toString('utf8')), folderOf(file))
}

/**
 * The book's table of contents: from the EPUB 3 navigation document, else the EPUB 2 NCX, else
 * the spine (titled by each page's first heading or <title>).
 *
 * @param {{ files: Map<string, Buffer> }} pkg - Package from readPackage
 * @param {{ nav: string|null, ncx: string|null, spine: string[] }} opf - From parseOpf
 * @returns {Array<{ title: string, href: string, level: number, children: Array }>} - Entries;
 *   hrefs are archive paths, with `#fragment` when an entry points into a file
 */
export function extractTocFromEpub(pkg, opf) {
	const nav = fromNavigationFile(pkg, opf.nav, parseNavDocument)
	if (nav.length) return nav
	const ncx = fromNavigationFile(pkg, opf.ncx, parseNcxDocument)
	if (ncx.length) return ncx
	return opf.spine.map((href) => ({ title: pageTitle(pkg, href), href, level: 1, children: [] }))
}
