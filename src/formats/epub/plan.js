/**
 * The imported book's layout, planned from the table of contents: siblings numbered in reading
 * order, an entry with children as a folder (its own text in README.md), a leaf as a file.
 * Names come from titles, reduced to safe slugs, so no TOC title can steer a path.
 */

/**
 * A file or folder name for a title: lower case ASCII letters and digits joined by hyphens.
 *
 * @param {string} title - TOC title
 * @returns {string} - Slug (`section` when nothing usable is left)
 */
export function fileSlug(title) {
	const slug = String(title)
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
	return slug || 'section'
}

/** The archive path and the fragment of a TOC href. */
function target(href) {
	const [file, fragment] = String(href).split('#')
	return { href: file, fragment: fragment || null }
}

/** Plans one level of the TOC inside `folder`. */
function planLevel(entries, folder, out) {
	const width = Math.max(2, String(entries.length).length)
	entries.forEach((entry, index) => {
		const name = `${String(index + 1).padStart(width, '0')}-${fileSlug(entry.title)}`
		const hasChildren = entry.children.length > 0
		const file = hasChildren ? `${folder}${name}/README.md` : `${folder}${name}.md`
		out.push({ path: file, title: entry.title, level: entry.level, ...target(entry.href) })
		if (hasChildren) planLevel(entry.children, `${folder}${name}/`, out)
	})
	return out
}

/**
 * Plans the output files for a table of contents, in reading order.
 *
 * @param {Array<{ title: string, href: string, level: number, children: Array }>} toc - From
 *   extractTocFromEpub (hrefs are archive paths, maybe with #fragment)
 * @returns {Array<{ path: string, title: string, level: number, href: string, fragment: string|null }>}
 *   - One entry per TOC entry: its output path and where its content starts
 */
export function planOutput(toc) {
	return planLevel(toc, '', [])
}
