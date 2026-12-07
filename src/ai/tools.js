/**
 * The tools the editing agent may call. Reads go through resolveInRoot and see the drafted text;
 * writes are only ever proposals recorded in the changeset (see src/changes/changeset.js), so
 * nothing reaches disk until a person saves the changeset.
 */
import fs from 'fs'
import { loadBook } from '../core/io.js'
import { createRenderer } from '../render/pipeline.js'
import { buildSearchIndex, loadSearchIndex, search } from '../search/index.js'
import { resolveAnnotations } from '../review/resolve.js'
import { proposeEdit, proposeFile, readVirtual } from '../changes/changeset.js'
import { resolveInRoot } from '../utils/paths.js'

const path = (description) => ({ type: 'string', description })

const RESOLVES = {
	type: 'array',
	items: { type: 'string' },
	description:
		'Ids of the review annotations this edit addresses (from list_annotations or a review packet)'
}

/** Tool definitions in the Messages API format. */
export const TOOLS = [
	{
		name: 'list_pages',
		description:
			'List the book’s pages in reading order, with each page’s path, title and headings.',
		input_schema: { type: 'object', properties: {} }
	},
	{
		name: 'read_page',
		description:
			'Read a page’s Markdown source (front matter included), as currently drafted: your earlier proposed edits are applied.',
		input_schema: {
			type: 'object',
			properties: { path: path('Page path, e.g. 02-architecture/01-data-flow.md') },
			required: ['path']
		}
	},
	{
		name: 'read_asset',
		description:
			'Read an SVG diagram’s source, as currently drafted. Other images are described, not returned.',
		input_schema: {
			type: 'object',
			properties: { path: path('Asset path, e.g. 02-architecture/diagram.svg') },
			required: ['path']
		}
	},
	{
		name: 'search',
		description:
			'Full-text search of the book; returns the best matching sections with a snippet each.',
		input_schema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] }
	},
	{
		name: 'list_annotations',
		description:
			'List review annotations (comments, suggestions, questions, notes) with the text they quote. Orphaned ones no longer match the page.',
		input_schema: {
			type: 'object',
			properties: {
				status: { type: 'string', enum: ['open', 'resolved', 'wontfix'] },
				path: path('Only annotations on this page')
			}
		}
	},
	{
		name: 'propose_edit',
		description:
			'Propose replacing text in a page or SVG. old_string must occur exactly once in the drafted file; include enough surrounding text to make it unique. Nothing is written until a person reviews and saves.',
		input_schema: {
			type: 'object',
			properties: {
				path: path('File to edit'),
				old_string: { type: 'string', description: 'Exact text to replace (unique in the file)' },
				new_string: { type: 'string', description: 'Replacement text' },
				resolves: RESOLVES
			},
			required: ['path', 'old_string', 'new_string']
		}
	},
	{
		name: 'propose_file',
		description:
			'Propose a new page or SVG diagram, or a complete rewrite of one. Prefer propose_edit for changes to existing files. Nothing is written until a person reviews and saves.',
		input_schema: {
			type: 'object',
			properties: {
				path: path('File to create or rewrite (.md or .svg)'),
				content: { type: 'string' },
				resolves: RESOLVES
			},
			required: ['path', 'content']
		}
	}
]

const json = (value) => ({ content: JSON.stringify(value, null, 2) })

/** Adds annotation ids an edit addresses to the changeset's `resolves`, without duplicates. */
function addResolves(changeset, ids) {
	if (!Array.isArray(ids)) return
	const known = new Set(changeset.resolves)
	for (const id of ids.filter((value) => typeof value === 'string' && !known.has(value))) {
		known.add(id)
		changeset.resolves.push(id)
	}
}

/** A drafted file's text, failing clearly when it does not exist. */
function drafted(changeset, root, file) {
	resolveInRoot(root, file)
	const text = readVirtual(changeset, root, file)
	if (text === null) throw new Error(`${file} does not exist`)
	return text
}

/** An asset: SVG source, or a description of a binary image. */
function asset(changeset, root, file) {
	if (/\.svg$/i.test(file)) return { content: drafted(changeset, root, file) }
	const full = resolveInRoot(root, file)
	if (!fs.existsSync(full) || !fs.statSync(full).isFile()) throw new Error(`${file} cannot be read`)
	return { content: `${file} is a binary image (${fs.statSync(full).size} bytes)` }
}

/** What an annotation points at: its quote, or the diagram element or image. */
function pointedAt({ quote, svg }) {
	if (quote) return quote.exact
	return svg.text ?? svg.elementId ?? svg.source
}

const withReplacement = (annotation) =>
	annotation.replacement === undefined ? {} : { replacement: annotation.replacement }

/** Compact annotation records for the model. */
function annotationSummary(annotation, files) {
	const { target } = annotation
	return {
		id: annotation.id,
		kind: annotation.kind,
		status: annotation.status,
		orphaned: annotation.orphaned,
		path: files.get(target.content) ?? target.content,
		section: annotation.anchor ? annotation.anchor.heading : target.heading,
		quote: pointedAt(target),
		body: annotation.body,
		...withReplacement(annotation)
	}
}

/** Pages in reading order with their paths, titles and headings. */
const listPages = ({ book, renderer }) =>
	json(
		book.contents.map((item) => ({
			path: item.file,
			title: item.title,
			headings: renderer.render(item).headings.map((heading) => heading.text)
		}))
	)

/** The best matching sections for a query. */
function searchBook(context, { query }) {
	context.index ??= loadSearchIndex(buildSearchIndex(context.book))
	return json(
		search(context.index, String(query ?? ''), 8).map((hit) => ({
			path: context.files.get(hit.id.split('#')[0]),
			page: hit.page,
			section: hit.section,
			snippet: hit.snippet
		}))
	)
}

/** Annotations, optionally only those with a status or on a page. */
async function listAnnotations({ root, files }, { status, path: file } = {}) {
	const { annotations } = await resolveAnnotations(root)
	const wanted = (a) => (!status || a.status === status) && (!file || a.path === file)
	return json(annotations.map((annotation) => annotationSummary(annotation, files)).filter(wanted))
}

function recordEdit({ root, changeset }, { resolves, ...input }) {
	const edit = proposeEdit(changeset, root, input)
	addResolves(changeset, resolves)
	return { content: `Recorded edit ${edit.id} to ${edit.path}` }
}

function recordFile({ root, changeset }, { resolves, ...input }) {
	const edit = proposeFile(changeset, root, input)
	addResolves(changeset, resolves)
	const what = changeset.base[edit.path] === null ? 'new file' : 'rewrite of'
	return { content: `Recorded edit ${edit.id}: ${what} ${edit.path}` }
}

const HANDLERS = {
	list_pages: listPages,
	read_page: ({ root, changeset }, { path: file }) => ({ content: drafted(changeset, root, file) }),
	read_asset: ({ root, changeset }, { path: file }) => asset(changeset, root, file),
	search: searchBook,
	list_annotations: listAnnotations,
	propose_edit: recordEdit,
	propose_file: recordFile
}

/**
 * The agent's tools for one book and changeset.
 *
 * @param {{ root: string, changeset: Object }} options - Book folder and the draft to record into
 * @returns {Promise<{ run: (name: string, input: Object) => Promise<{ content: string, isError?: boolean }> }>}
 *   Toolbox: `run` never throws; failures come back with `isError` for the model to act on
 */
export async function createToolbox({ root, changeset }) {
	const book = await loadBook(root)
	const context = {
		root,
		changeset,
		book,
		files: new Map(book.contents.map((item) => [item.id, item.file])),
		renderer: createRenderer({ target: 'site', book, mermaid: { command: null } }),
		index: null
	}
	return {
		async run(name, input = {}) {
			try {
				if (!HANDLERS[name]) throw new Error(`Unknown tool: ${name}`)
				return await HANDLERS[name](context, input ?? {})
			} catch (error) {
				return { content: error.message, isError: true }
			}
		}
	}
}
