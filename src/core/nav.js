import { extractHeadings } from '../render/headings.js'
import { humanise } from '../utils.js'

const LANDING_PAGE = /^(readme|index)\.(md|markdown)$/i
const NUMERIC_PREFIX = /^\d+-/

/**
 * @typedef {Object} NavNode
 * @property {string} id - Content id of the page, or the folder path for a section without one
 * @property {string} title - Display title
 * @property {string} [path] - Source file of the page (absent for a folder without a landing page)
 * @property {Array<{depth: number, id: string, text: string}>} headings - Page outline
 * @property {NavNode[]} children - Nested pages and sections
 */

/**
 * Creates a nav node for a content item.
 *
 * @param {Object} item - Content item with `id`, `file`, `title`, `content`
 * @returns {NavNode} - Page node
 */
function pageNode(item) {
	return {
		id: item.id,
		title: item.title,
		path: item.file,
		headings: extractHeadings(item.content ?? ''),
		children: []
	}
}

/**
 * Returns the section node for a folder, creating it (and its parents) on first use.
 *
 * @param {string} folder - `/`-separated folder path ('' for the root)
 * @param {Map<string, NavNode>} sections - Sections created so far, by folder path
 * @param {NavNode[]} root - Top-level nodes
 * @returns {NavNode[]} - The list that items of this folder are appended to
 */
function childrenOf(folder, sections, root) {
	if (folder === '') return root
	if (!sections.has(folder)) {
		const name = folder.split('/').pop()
		const section = {
			id: folder,
			title: humanise(name.replace(NUMERIC_PREFIX, '')),
			headings: [],
			children: []
		}
		sections.set(folder, section)
		const parent = folder.includes('/') ? folder.slice(0, folder.lastIndexOf('/')) : ''
		childrenOf(parent, sections, root).push(section)
	}
	return sections.get(folder).children
}

/**
 * Builds the navigation tree of a book from its contents, which must already be in reading
 * order. Folders become sections; a folder's README.md / index.md is the section's own page.
 *
 * @param {{ contents: Array<Object> }} book - Book with ordered contents
 * @returns {NavNode[]} - Top-level nav nodes
 */
export function buildNav(book) {
	const root = []
	const sections = new Map()

	for (const item of book.contents) {
		const parts = item.file.split('/')
		const folder = parts.slice(0, -1).join('/')
		const page = pageNode(item)

		if (folder !== '' && LANDING_PAGE.test(parts.at(-1))) {
			childrenOf(folder, sections, root)
			Object.assign(sections.get(folder), { ...page, children: sections.get(folder).children })
		} else {
			childrenOf(folder, sections, root).push(page)
		}
	}
	return root
}
