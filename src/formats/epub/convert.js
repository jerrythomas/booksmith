/**
 * Converting the split pages into the imported book: Markdown pages with front matter, assets
 * under `assets/` at their own relative paths, and links rewritten to the imported files and to
 * the heading slugs the reader generates (extractHeadings, the renderer's own rule). Links are
 * resolved in two passes: first to placeholders, then, once every page is Markdown, to
 * `relative/path.md#slug`.
 */
import path from 'path'
import { htmlToMarkdown } from './html-to-md.js'
import { resolveHref, folderOf } from './package.js'
import { extractHeadings } from '../../render/headings.js'

const HEADING = /^h[1-6]$/i
const EXTERNAL = /^([a-z][a-z0-9+.-]*:|\/\/)/i
/** A link placeholder, in Markdown (`](…)`) or in kept HTML (`href="…"`). */
const PLACEHOLDER = /(\]\(|href=")booksmith-link-(\d+)(\)|")/g

/** The book folder that holds every imported asset. */
const ASSETS = 'assets'

/**
 * Where an asset goes in the imported book: under `assets/`, at its path relative to the package
 * document, or at its archive path when it lies outside the package folder (never above the book
 * folder).
 *
 * @param {string} archivePath - Asset's path in the archive
 * @param {string} opfDir - Package document's folder in the archive
 * @returns {string} - Book-relative path
 */
export function assetPath(archivePath, opfDir) {
	const relative = opfDir ? path.posix.relative(opfDir, archivePath) : archivePath
	return `${ASSETS}/${relative.startsWith('..') ? archivePath : relative}`
}

/** The book's assets: manifest files that are not pages or navigation, at their book paths. */
function collectAssets({ pkg, opf, plan }) {
	const pages = new Set([...opf.spine, ...plan.map((entry) => entry.href), opf.nav, opf.ncx])
	return [...opf.items.values()]
		.filter((item) => !pages.has(item.href) && pkg.files.has(item.href))
		.map((item) => ({
			archive: item.href,
			file: assetPath(item.href, pkg.opfDir),
			content: pkg.files.get(item.href)
		}))
}

/** The page an element came from (split.js wraps each slice with its source). */
const sourceOf = (node) =>
	node.closest?.('[data-epub-source]')?.getAttribute('data-epub-source') ?? null

/** Records one element's anchors: `page#id` for its id, and `page` the first time a page appears. */
function recordElement(targets, element, place) {
	const source = sourceOf(element)
	if (!source) return
	if (element.id) targets.set(`${source}#${element.id}`, place)
	if (!targets.has(source)) targets.set(source, { index: place.index, heading: -1 })
}

/** Records where a segment's anchors land: the segment and the heading at or before each. */
function recordAnchors(targets, segment, index) {
	let heading = -1
	for (const element of segment.querySelectorAll('*')) {
		if (HEADING.test(element.localName)) heading += 1
		recordElement(targets, element, { index, heading })
	}
}

/**
 * Where each anchor lands: `page#id` (and `page` alone) to a segment and the ordinal of the
 * heading at or before the anchor (-1 when none). A page alone goes to the entry starting it.
 */
function anchorMap(segments, plan) {
	const targets = new Map()
	segments.forEach((segment, index) => recordAnchors(targets, segment, index))
	const starts = plan
		.map((entry, index) => ({ entry, index }))
		.filter(({ entry }) => !entry.fragment)
	for (const { entry, index } of starts.reverse()) targets.set(entry.href, { index, heading: -1 })
	// a link to a page's <body id> (as Calibre writes) means the page itself
	for (const wrapper of segments.flatMap((s) => [...s.querySelectorAll('[data-epub-body-id]')])) {
		const page = wrapper.getAttribute('data-epub-source')
		const anchor = `${page}#${wrapper.getAttribute('data-epub-body-id')}`
		if (!targets.has(anchor) && targets.has(page)) targets.set(anchor, targets.get(page))
	}
	return targets
}

/** The archive page and fragment a link points at, or null when it cannot be resolved. */
function linkTarget(href, base) {
	const fragment = href.includes('#') ? href.slice(href.indexOf('#') + 1) : null
	if (href.startsWith('#')) return { page: base, fragment }
	try {
		return { page: resolveHref(folderOf(base ?? ''), href), fragment }
	} catch {
		return null
	}
}

/** A relative link from one book file to another (or to a fragment of itself). */
function relativeLink(from, to, slug) {
	const file = from === to ? '' : path.posix.relative(path.posix.dirname(from), to)
	return `${file}${slug ? `#${slug}` : ''}` || path.posix.basename(to)
}

/** The link and image hooks for one page: placeholders for links, relative paths for images. */
function hooks(context, from) {
	const { targets, assetFiles, links, warnings } = context
	const link = (href, node) => {
		if (EXTERNAL.test(href)) return href
		const target = linkTarget(href, sourceOf(node))
		const anchor =
			target && targets.get(target.fragment ? `${target.page}#${target.fragment}` : target.page)
		if (!anchor) {
			warnings.push(`${from} links to ${href}, which is not in the book`)
			return href
		}
		links.push({ from, ...anchor })
		return `booksmith-link-${links.length - 1}`
	}
	const image = (src, node) => {
		if (EXTERNAL.test(src)) return src
		const target = linkTarget(src, sourceOf(node))
		const file = target && assetFiles.get(target.page)
		if (!file) warnings.push(`${from} shows ${src}, which is not in the book`)
		return file ? relativeLink(from, file) : src
	}
	return { link, image }
}

/** Second pass: placeholders become relative links to written files and heading slugs. */
function finishPages(context, markdown) {
	const { plan, links } = context
	const headings = markdown.map((text) => extractHeadings(text))
	const skipped = (index) => !markdown[index] && plan[index].path.endsWith('README.md')
	// a link to an empty parent README (not written) goes to where the content starts: the next file
	const written = (index) => {
		let target = index
		while (skipped(target) && target + 1 < plan.length) target += 1
		return target
	}
	const resolve = (match, open, n, close) => {
		const { from, index, heading } = links[Number(n)]
		const target = written(index)
		return `${open}${relativeLink(from, plan[target].path, headings[target][heading]?.id)}${close}`
	}
	return plan
		.map((entry, index) => ({ entry, index, body: markdown[index].replace(PLACEHOLDER, resolve) }))
		.filter(({ index }) => !skipped(index))
		.map(({ entry, body }) => ({
			file: entry.path,
			title: entry.title,
			frontMatter: { title: entry.title, source: entry.href },
			content: `${body || `# ${entry.title}`}\n`
		}))
}

/**
 * Converts the split pages into the imported book's pages and assets.
 *
 * @param {{ pkg: Object, opf: Object, plan: Array<Object>, segments: Element[] }} input - From
 *   readPackage, parseOpf, planOutput and splitContent
 * @returns {{ contents: Array<Object>, assets: Array<Object>, assetFiles: Map<string, string>,
 *   warnings: string[] }} - Pages (file, title, front matter, Markdown), assets (file, content),
 *   each asset's archive path → book path, and unresolved links
 */
export function convertBook({ pkg, opf, plan, segments }) {
	const assets = collectAssets({ pkg, opf, plan })
	const context = {
		plan,
		targets: anchorMap(segments, plan),
		assetFiles: new Map(assets.map((asset) => [asset.archive, asset.file])),
		links: [],
		warnings: []
	}
	const markdown = segments.map((segment, index) =>
		htmlToMarkdown(segment, hooks(context, plan[index].path))
	)
	const contents = finishPages(context, markdown)
	return {
		contents,
		assets: assets.map(({ file, content }) => ({ file, content })),
		assetFiles: context.assetFiles,
		warnings: context.warnings
	}
}
