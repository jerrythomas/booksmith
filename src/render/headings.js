import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import { toString } from 'mdast-util-to-string'
import GithubSlugger from 'github-slugger'
import { visit } from 'unist-util-visit'

const parser = unified().use(remarkParse).use(remarkGfm)

/**
 * Lists the headings of a Markdown body with the ids the renderer gives them: GitHub-style
 * slugs of the heading text, made unique in document order (`notes`, `notes-1`, …).
 *
 * @param {string} markdown - Markdown body (front matter already removed)
 * @returns {Array<{ depth: number, id: string, text: string }>} - Headings in document order
 */
export function extractHeadings(markdown) {
	const slugger = new GithubSlugger()
	const headings = []
	// every heading in the tree (including inside blockquotes and lists), as rehype-slug does
	visit(parser.parse(markdown), 'heading', (node) => {
		const text = toString(node)
		headings.push({ depth: node.depth, id: slugger.slug(text), text })
	})
	return headings
}
