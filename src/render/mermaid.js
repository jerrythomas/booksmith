import { execFileSync } from 'child_process'
import { createHash } from 'crypto'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { fromHtml } from 'hast-util-from-html'
import { toHtml } from 'hast-util-to-html'
import { toString } from 'hast-util-to-string'
import { visit, SKIP } from 'unist-util-visit'
import { sanitizeNode, SANITIZE_SCHEMA } from './sanitize.js'

const DIAGRAM_FOLDER = '_diagrams'
/** Text labels instead of HTML in foreignObject (which the sanitiser removes). */
const MERMAID_CONFIG = { securityLevel: 'strict', flowchart: { htmlLabels: false } }
const MISSING_CLI = 'Mermaid CLI (mmdc) not found; diagrams left as code'

/** Generated diagrams keep their <style> (CSS cannot run script); everything else as usual. */
const GENERATED_SVG_SCHEMA = {
	...SANITIZE_SCHEMA,
	tagNames: [...SANITIZE_SCHEMA.tagNames, 'style'],
	strip: SANITIZE_SCHEMA.strip.filter((tag) => tag !== 'style')
}

/**
 * Finds `mmdc` on the PATH.
 *
 * @returns {string[]|null} - Command to run, or null when the CLI is not installed
 */
function findMmdc() {
	const found = (process.env.PATH ?? '')
		.split(path.delimiter)
		// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- PATH folders with a fixed binary name
		.map((folder) => path.join(folder, 'mmdc'))
		.find((candidate) => fs.existsSync(candidate))
	return found ? [found] : null
}

/**
 * The command used to render diagrams: an explicit `[file, ...args]`, `null` to disable, or
 * (when not given) `mmdc` from the PATH.
 *
 * @param {string[]|string|null|undefined} option - `mermaid.command` option
 * @returns {string[]|null} - Command, or null when diagrams cannot be rendered
 */
export function mermaidCommand(option) {
	if (option === undefined) return findMmdc()
	if (option === null) return null
	return Array.isArray(option) ? option : [option]
}

/**
 * Runs the Mermaid CLI on one diagram and returns the SVG it writes.
 *
 * @param {string[]} command - `[file, ...args]`
 * @param {string} source - Mermaid source
 * @returns {string} - SVG markup
 */
function runMermaid(command, source) {
	const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'booksmith-mermaid-'))
	try {
		const input = path.join(folder, 'diagram.mmd')
		const output = path.join(folder, 'diagram.svg')
		const config = path.join(folder, 'config.json')
		fs.writeFileSync(input, source)
		fs.writeFileSync(config, JSON.stringify(MERMAID_CONFIG))
		const [file, ...args] = command
		execFileSync(file, [...args, '-i', input, '-o', output, '-c', config, '-b', 'transparent'], {
			stdio: 'pipe',
			timeout: 60_000
		})
		return fs.readFileSync(output, 'utf8')
	} finally {
		fs.rmSync(folder, { recursive: true, force: true })
	}
}

/**
 * Sanitises a generated SVG and serialises it as a standalone, well-formed SVG file.
 *
 * @param {string} markup - SVG produced by the Mermaid CLI
 * @returns {string} - Safe SVG file content
 */
function safeSvgFile(markup) {
	const root = fromHtml(markup, { fragment: true })
	const svg = root.children.find((node) => node.type === 'element' && node.tagName === 'svg')
	if (!svg) throw new Error('Mermaid CLI did not produce an SVG')
	const clean = sanitizeNode(svg, '', GENERATED_SVG_SCHEMA)
	clean.properties.xmlns = 'http://www.w3.org/2000/svg'
	return toHtml(clean, { space: 'svg', closeSelfClosing: true, closeEmptyElements: true })
}

/**
 * Whether a hast element is a fenced ```mermaid code block (`<pre><code class="language-mermaid">`).
 *
 * @param {Object} node - hast element
 * @returns {Object|undefined} - The code element when it is one
 */
function mermaidCode(node) {
	if (node.tagName !== 'pre') return undefined
	const code = node.children.find((child) => child.tagName === 'code')
	return (code?.properties.className ?? []).includes('language-mermaid') ? code : undefined
}

/**
 * Image element shown in place of a diagram.
 *
 * @param {string} src - Image source for the target
 * @returns {Object} - hast figure
 */
function diagramFigure(src) {
	return {
		type: 'element',
		tagName: 'figure',
		properties: { className: ['mermaid'] },
		children: [
			{ type: 'element', tagName: 'img', properties: { src, alt: 'Diagram' }, children: [] }
		]
	}
}

/** Whether a fence gave its diagram an id or a caption. */
const hasMeta = (meta) => Boolean(meta.id) || meta.caption !== undefined

/** The rendered figure, or a figure around a diagram left as code. */
const asFigure = (node) =>
	node.tagName === 'figure'
		? node
		: {
				type: 'element',
				tagName: 'figure',
				properties: { className: ['mermaid-source'] },
				children: [node]
			}

const figcaption = (value) => ({
	type: 'element',
	tagName: 'figcaption',
	properties: {},
	children: [{ type: 'text', value }]
})

/**
 * Gives a diagram its fence meta (`{#fig:flow caption="…"}`): the caption, and the figure id that
 * rehypeFigures (figures.js) numbers. A diagram left as code is wrapped in a figure when it has
 * an id, so references to it still lead somewhere.
 *
 * @param {Object} node - The rendered figure, or the code block left in place
 * @param {{ id?: string, caption?: string }} meta - Fence meta
 * @returns {Object} - The node to put in the page
 */
function withMeta(node, meta) {
	if (!hasMeta(meta)) return node
	const figure = asFigure(node)
	if (meta.caption !== undefined) figure.children.push(figcaption(meta.caption))
	if (meta.id) figure.data = { figure: { id: meta.id } }
	return figure
}

/**
 * Renders one diagram (once per distinct source) and returns the figure that replaces it.
 *
 * @param {Object} code - hast code element holding the Mermaid source
 * @param {{ target: string, context: Object, command: string[] }} options - Plugin options
 * @returns {Object} - hast figure
 */
function renderedFigure(code, { target, context, command }) {
	const source = toString(code)
	const hash = createHash('sha256').update(source).digest('hex').slice(0, 12)
	const file = `${DIAGRAM_FOLDER}/${hash}.svg`
	if (!context.generated.has(file)) {
		const content = safeSvgFile(runMermaid(command, source))
		context.generated.set(file, { file, type: 'image/svg+xml', content })
	}
	const from = path.posix.dirname(context.item.file ?? '')
	return diagramFigure(target === 'site' ? `/${file}` : path.posix.relative(from, file))
}

/**
 * The first meaningful line of a failed CLI run: its stderr if any, else the error message.
 *
 * @param {Error & { stderr?: Buffer|string }} error - Error from execFileSync or safeSvgFile
 * @returns {string} - One-line reason
 */
function firstLine(error) {
	const text = error.stderr?.toString() || error.message
	return (
		text
			.split('\n')
			.find((line) => line.trim() !== '')
			?.trim() ?? 'unknown error'
	)
}

/**
 * Rehype plugin: renders ```mermaid blocks with the Mermaid CLI into generated SVG files shown
 * through <img> (which browsers sandbox). Without the CLI, blocks stay as code and the page gets
 * one warning. Generated files go to `context.generated`; warnings to `context.warnings`.
 *
 * @param {{ target: 'site'|'epub', context: Object, command: string[]|null }} options
 * @returns {Function} - Transformer
 */
export function rehypeMermaid(options) {
	const { context, command } = options
	// A CLI that fails once (e.g. no headless browser) is not re-run for every later diagram.
	let failure = command ? null : MISSING_CLI
	return (tree) => {
		let found = false
		visit(tree, 'element', (node, position, parent) => {
			const code = mermaidCode(node)
			if (!code) return undefined
			found = true
			const meta = context.fences.mermaid.shift() ?? {}
			let placed = node
			if (!failure) {
				try {
					placed = renderedFigure(code, options)
				} catch (error) {
					failure = `Mermaid CLI failed (${firstLine(error)}); diagram left as code`
				}
			}
			parent.children[position] = withMeta(placed, meta)
			return SKIP
		})
		if (found && failure) {
			context.warnings.push({ type: 'render', from: context.item.id, message: failure })
		}
	}
}
