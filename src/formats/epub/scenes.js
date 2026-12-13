/**
 * EPUB fallback for emaki stories: a reading system shows one page at a time, so each scene
 * becomes its own content document, in scene order. The first document keeps the page's own
 * name (the nav and links to the page still work) and holds anything before the first scene;
 * links to anything inside the story are then pointed at the document that now holds it.
 */
import path from 'path'
import { visit } from 'unist-util-visit'

const SCHEME = /^[a-z][a-z\d+.-]*:|^\/\//i

const isScene = (node) =>
	node.type === 'element' &&
	node.tagName === 'section' &&
	(node.properties.className ?? []).includes('emaki-scene')

/** The document name of a later scene: `story.xhtml` → `story--river.xhtml`. */
const sceneFile = (file, id) => file.replace(/\.xhtml$/, `--${id}.xhtml`)

/**
 * Splits a rendered emaki page at its top-level scenes.
 *
 * @param {Object} tree - hast root of the page
 * @param {string} file - The page's XHTML path
 * @returns {Array<{ file: string, scene: string|null, tree: Object }>} - Documents in order
 */
export function splitScenes(tree, file) {
	const parts = [{ file, scene: null, children: [] }]
	for (const node of tree.children) {
		const part = parts.at(-1)
		if (isScene(node) && part.scene !== null) {
			parts.push({
				file: sceneFile(file, node.properties.id),
				scene: node.properties.id,
				children: []
			})
		} else if (isScene(node)) {
			part.scene = node.properties.id
		}
		parts.at(-1).children.push(node)
	}
	return parts.map(({ children, ...part }) => ({ ...part, tree: { type: 'root', children } }))
}

/** Decodes percent-escapes, keeping the text when an escape is malformed. */
function safeDecode(value) {
	try {
		return decodeURIComponent(value)
	} catch {
		return value
	}
}

/**
 * Where each id of a split story now lives: `page.xhtml#id` → the document holding it.
 *
 * @param {Array<Object>} documents - `{ file, page, tree }` for every packaged document
 * @returns {Map<string, string>} - Id locations, for stories split into several documents
 */
function idLocations(documents) {
	const split = new Set(documents.filter((doc) => doc.file !== doc.page).map((doc) => doc.page))
	const locations = new Map()
	documents
		.filter((doc) => split.has(doc.page))
		.forEach((doc) =>
			visit(doc.tree, 'element', (node) => {
				if (typeof node.properties.id === 'string')
					locations.set(`${doc.page}#${node.properties.id}`, doc.file)
			})
		)
	return locations
}

/**
 * The page and fragment a relative link with a fragment points at, or null for other links.
 *
 * @param {string} href - Link as written
 * @param {Object} doc - Document containing it (`file`, `page`)
 * @returns {{ page: string, fragment: string, current: string }|null} - The page it names, the
 *   fragment, and the document it leads to today
 */
function fragmentLink(href, doc) {
	const hash = href.indexOf('#')
	if (hash < 0 || SCHEME.test(href)) return null
	const target = href.slice(0, hash)
	const page = target
		? path.posix.normalize(path.posix.join(path.posix.dirname(doc.file), safeDecode(target)))
		: doc.page
	return { page, fragment: href.slice(hash + 1), current: target ? page : doc.file }
}

/**
 * The new href of a link into a split story, or null when it stays as it is.
 *
 * @param {string} href - Link as written
 * @param {Object} doc - Document containing it (`file`, `page`)
 * @param {Map<string, string>} locations - Result of idLocations
 * @returns {string|null} - Href
 */
function retargeted(href, doc, locations) {
	const link = fragmentLink(href, doc)
	if (!link) return null
	const holder = locations.get(`${link.page}#${safeDecode(link.fragment)}`)
	if (!holder || holder === link.current) return null
	if (holder === doc.file) return `#${link.fragment}`
	return `${encodeURI(path.posix.relative(path.posix.dirname(doc.file), holder))}#${link.fragment}`
}

/**
 * Points links into split stories at the documents now holding their targets. Documents whose
 * links changed are marked `changed`.
 *
 * @param {Array<{ file: string, page: string, tree: Object }>} documents - Every packaged
 *   document: its path, the path of the page it came from, and its hast
 * @returns {Array<Object>} - The same documents
 */
export function retargetLinks(documents) {
	const locations = idLocations(documents)
	if (locations.size === 0) return documents
	documents.forEach((doc) =>
		visit(doc.tree, 'element', (node) => {
			if (node.tagName !== 'a' || typeof node.properties.href !== 'string') return
			const href = retargeted(node.properties.href, doc, locations)
			if (href === null) return
			node.properties.href = href
			doc.changed = true
		})
	)
	return documents
}
