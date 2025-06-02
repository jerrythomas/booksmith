/**
 * EPUB Navigation Parser
 * 
 * This module handles parsing of EPUB navigation structures from both
 * EPUB3 (nav.xhtml) and EPUB2 (toc.ncx) formats.
 */

import { JSDOM } from 'jsdom'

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
	
	// First, try to find EPUB3 nav document from manifest
	const navItem = manifest.find(item => 
		item.properties && Array.isArray(item.properties) && item.properties.includes('nav')
	)
	
	if (navItem && navItem.href) {
		const navPath = opfDir ? `${opfDir}/${navItem.href}` : navItem.href
		const navFile = files.find(file => file.path === navPath)
		
		if (navFile) {
			return {
				type: 'epub3',
				file: navFile,
				path: navPath
			}
		}
	}
	
	// Fall back to looking for toc.ncx (EPUB2)
	const ncxItem = manifest.find(item => 
		item['media-type'] === 'application/x-dtbncx+xml' ||
		(item.href && item.href.endsWith('.ncx'))
	)
	
	if (ncxItem && ncxItem.href) {
		const ncxPath = opfDir ? `${opfDir}/${ncxItem.href}` : ncxItem.href
		const ncxFile = files.find(file => file.path === ncxPath)
		
		if (ncxFile) {
			return {
				type: 'epub2',
				file: ncxFile,
				path: ncxPath
			}
		}
	}
	
	// Last resort: search by filename patterns
	// First try nav.xhtml, nav.html, or files containing 'navigation'
	const navFile = files.find(file => 
		file.path.endsWith('nav.xhtml') || 
		file.path.endsWith('nav.html') ||
		file.path.includes('navigation')
	)
	
	if (navFile) {
		return {
			type: 'epub3',
			file: navFile,
			path: navFile.path
		}
	}
	
	// Then try .ncx files or toc.ncx
	const ncxFile = files.find(file => 
		file.path.endsWith('.ncx') ||
		file.path.includes('toc.ncx')
	)
	
	if (ncxFile) {
		return {
			type: 'epub2',
			file: ncxFile,
			path: ncxFile.path
		}
	}
	
	return null
}

/**
 * Parses EPUB3 navigation document (nav.xhtml)
 * 
 * @param {string} navContent - Content of the navigation document
 * @returns {Array<Object>} - Hierarchical TOC structure
 */
export function parseNavDocument(navContent) {
	try {
		const dom = new JSDOM(navContent, { contentType: 'application/xhtml+xml' })
		const document = dom.window.document
		
		// Find the TOC nav element
		const tocNav = document.querySelector('nav[epub\\:type="toc"], nav[*|type="toc"]') ||
					   document.querySelector('nav#toc') ||
					   document.querySelector('nav')
		
		if (!tocNav) {
			console.warn('No TOC navigation element found in nav document')
			return []
		}
		
		// Find the main list (ol or ul)
		const mainList = tocNav.querySelector('ol, ul')
		if (!mainList) {
			console.warn('No list found in TOC navigation')
			return []
		}
		
		return parseNavList(mainList, 1)
		
	} catch (error) {
		console.error('Failed to parse EPUB3 navigation document:', error)
		return []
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
		const link = li.querySelector('a')
		if (!link) return
		
		const title = link.textContent?.trim() || `Section ${index + 1}`
		const href = link.getAttribute('href') || ''
		
		const entry = {
			title,
			href,
			level,
			children: []
		}
		
		// Look for nested lists
		const nestedList = li.querySelector('ol, ul')
		if (nestedList) {
			entry.children = parseNavList(nestedList, level + 1)
		}
		
		entries.push(entry)
	})
	
	return entries
}

/**
 * Parses EPUB2 NCX document (toc.ncx)
 * 
 * @param {string} ncxContent - Content of the NCX document
 * @returns {Promise<Array<Object>>} - Hierarchical TOC structure
 */
export async function parseNcxDocument(ncxContent) {
	// TODO: Implement EPUB2 NCX parsing
	return []
}

/**
 * Extracts TOC structure from EPUB package
 * 
 * @param {Array<Object>} files - All files from the EPUB
 * @param {Array<Object>} manifest - Manifest items from OPF
 * @param {string} opfDir - Directory containing the OPF file
 * @returns {Promise<Array<Object>>} - Hierarchical TOC structure
 */
export async function extractTocFromEpub(files, manifest, opfDir) {
	// TODO: Implement TOC extraction coordinator
	return []
}