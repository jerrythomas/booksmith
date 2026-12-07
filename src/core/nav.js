import { unified } from 'unified'
import remarkParse from 'remark-parse'
import { toString } from 'mdast-util-to-string'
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

export const SUMMARY_FILE = 'SUMMARY.md'
const summaryParser = unified().use(remarkParse)

/**
 * Reads the link (or plain label) at the start of a SUMMARY.md list item.
 *
 * @param {Object} listItem - mdast listItem
 * @returns {{ href?: string, text: string }} - Normalised relative href (no fragment) and label
 */
function entryOf(listItem) {
	const paragraph = listItem.children.find((node) => node.type === 'paragraph')
	const link = paragraph?.children.find((node) => node.type === 'link')
	if (!link) return { text: paragraph ? toString(paragraph) : '' }
	const href = decodeURI(link.url).replace(/^\.\//, '').split('#')[0]
	return { href, text: toString(link) }
}

/**
 * Nav nodes for one SUMMARY.md entry: a page, a plain label section, or (for a link to a missing
 * file) just its children, with a warning.
 *
 * @param {{ href?: string, text: string }} entry - Link or label
 * @param {Object} [item] - Content item the link resolves to
 * @param {NavNode[]} children - Nodes of the nested list
 * @param {Object} state - `{ warnings: Object[] }`
 * @returns {NavNode[]} - Nodes to insert
 */
function entryNodes(entry, item, children, state) {
	if (item) return [{ ...pageNode(item), title: entry.text || item.title, children }]
	if (!entry.href) return [{ id: entry.text, title: entry.text, headings: [], children }]
	state.warnings.push({
		type: 'nav',
		file: entry.href,
		message: `${SUMMARY_FILE} links to ${entry.href}, which does not exist`
	})
	return children
}

/**
 * Turns a SUMMARY.md list into nav nodes, recording the content items it uses in order.
 *
 * @param {Object} list - mdast list
 * @param {Object} state - `{ byFile: Map, used: Object[], warnings: Object[] }`
 * @returns {NavNode[]} - Nodes for this list
 */
function nodesFromList(list, state) {
	return list.children.flatMap((listItem) => {
		const entry = entryOf(listItem)
		const item = entry.href ? state.byFile.get(entry.href) : undefined
		if (item) state.used.push(item)
		const nested = listItem.children.find((node) => node.type === 'list')
		return entryNodes(entry, item, nested ? nodesFromList(nested, state) : [], state)
	})
}

/**
 * Builds the navigation from a GitBook-style SUMMARY.md, which decides order and nesting.
 * Content it does not list is appended under an "Other" section, with a warning per file.
 *
 * @param {string} summary - SUMMARY.md body
 * @param {Array<Object>} contents - Content items (without SUMMARY.md)
 * @returns {{ nav: NavNode[], contents: Array<Object>, warnings: Array<Object> }} - Nav, contents
 *   reordered to match it, and warnings
 */
export function navFromSummary(summary, contents) {
	const state = {
		byFile: new Map(contents.map((item) => [item.file, item])),
		used: [],
		warnings: []
	}
	const nav = summaryParser
		.parse(summary)
		.children.filter((node) => node.type === 'list')
		.flatMap((list) => nodesFromList(list, state))

	const unlisted = contents.filter((item) => !state.used.includes(item))
	if (unlisted.length > 0) {
		nav.push({ id: 'other', title: 'Other', headings: [], children: unlisted.map(pageNode) })
		unlisted.forEach((item) =>
			state.warnings.push({
				type: 'nav',
				file: item.file,
				message: `${item.file} is not listed in ${SUMMARY_FILE}`
			})
		)
	}

	const ordered = [...new Set([...state.used, ...unlisted])]
	return {
		nav,
		contents: ordered.map((item, index) => ({ ...item, order: index + 1 })),
		warnings: state.warnings
	}
}
