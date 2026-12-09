/**
 * Changesets: the AI's (or anyone's) proposed edits to a book, drafted in memory and saved only
 * after review. Edits are `replace` (an exact, unique search string and its replacement, the
 * contract of Claude Code's Edit tool) or `write` (a whole file). The drafted text of a file is
 * its text on disk with the non-rejected edits applied in order; nothing is written while
 * drafting. `base` keeps a hash of each original file (null for new files) to detect conflicts.
 */
import fs from 'fs'
import path from 'path'
import { createHash } from 'crypto'
import { ulid } from '../review/ulid.js'
import { resolveInRoot } from '../utils/paths.js'
import { checkSvg } from './svg.js'

const ID = /^cs_[0-9A-Z]{26}$/

export const hashText = (text) => createHash('sha256').update(text).digest('hex')

/**
 * A new, empty draft.
 *
 * @param {{ summary?: string, resolves?: string[] }} [fields] - Summary and annotation ids it resolves
 * @returns {Object} - Changeset
 */
export function createChangeset({ summary = '', resolves = [] } = {}) {
	return { id: `cs_${ulid()}`, status: 'draft', summary, resolves, base: {}, edits: [] }
}

/** The file's text on disk, or null when it does not exist. */
function onDisk(root, file) {
	const full = resolveInRoot(root, file)
	return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null
}

const occurrences = (text, search) => text.split(search).length - 1

/** `text` with the first occurrence of `search` replaced (no `$` pattern expansion). */
function replaceOnce(text, search, replacement) {
	const at = text.indexOf(search)
	return `${text.slice(0, at)}${replacement}${text.slice(at + search.length)}`
}

/** One edit applied to a text, or undefined when a replacement no longer finds its text. */
function applyEdit(text, edit) {
	if (edit.op === 'write') return edit.content
	return text !== null && occurrences(text, edit.old) === 1
		? replaceOnce(text, edit.old, edit.new)
		: undefined
}

/**
 * A file's drafted text, and the edits that no longer apply (after an earlier one was rejected).
 *
 * @param {Object} changeset - Changeset
 * @param {string} root - Book folder
 * @param {string} file - Book-relative path
 * @returns {{ content: string|null, failed: number[] }} - Text (null if the file does not exist)
 */
export function draftFile(changeset, root, file) {
	const failed = []
	const pending = changeset.edits.filter((edit) => edit.path === file && edit.accepted !== false)
	const content = pending.reduce(
		(text, edit) => {
			const next = applyEdit(text, edit)
			if (next === undefined) failed.push(edit.id)
			return next ?? text
		},
		onDisk(root, file)
	)
	return { content, failed }
}

/**
 * A file's drafted text.
 *
 * @param {Object} changeset - Changeset
 * @param {string} root - Book folder
 * @param {string} file - Book-relative path
 * @returns {string|null} - Text, or null if the file does not exist in the draft either
 */
export function readVirtual(changeset, root, file) {
	return draftFile(changeset, root, file).content
}

/**
 * The drafted text of every file the changeset touches (files whose edits were all rejected are
 * left out).
 *
 * @param {Object} changeset - Changeset
 * @param {string} root - Book folder
 * @returns {Record<string, string>} - Text by book-relative path
 */
export function virtualFiles(changeset, root) {
	const touched = new Set(
		changeset.edits.filter((edit) => edit.accepted !== false).map((edit) => edit.path)
	)
	return Object.fromEntries([...touched].map((file) => [file, readVirtual(changeset, root, file)]))
}

/** Records the original's hash the first time a file is touched. */
function rememberBase(changeset, root, file) {
	if (file in changeset.base) return
	const original = onDisk(root, file)
	changeset.base[file] = original === null ? null : hashText(original)
}

const nextId = (changeset) => Math.max(0, ...changeset.edits.map((edit) => edit.id)) + 1

/** Throws unless the search and replacement strings are usable. */
function checkStrings(search, replacement) {
	if (typeof search !== 'string' || !search) throw new Error('old_string is empty')
	if (typeof replacement !== 'string') throw new Error('new_string must be text')
	if (search === replacement) throw new Error('old_string and new_string are identical')
}

/** Throws, with guidance for the model, unless `search` occurs exactly once in the drafted file. */
function checkUnique(current, file, search) {
	if (current === null) throw new Error(`${file} does not exist; use propose_file to create it`)
	const count = occurrences(current, search)
	if (count === 1) return
	throw new Error(
		count === 0
			? `old_string not found in ${file}; read the page again and copy it exactly`
			: `old_string occurs ${count} times in ${file}; include more surrounding text so it is unique`
	)
}

/**
 * Drafts a replacement of text that occurs exactly once in the drafted file.
 *
 * @param {Object} changeset - Changeset (modified)
 * @param {string} root - Book folder
 * @param {{ path: string, old_string: string, new_string: string }} input - Edit
 * @returns {Object} - The recorded edit
 */
export function proposeEdit(
	changeset,
	root,
	{ path: file, old_string: search, new_string: replacement }
) {
	resolveInRoot(root, file, { write: true })
	checkStrings(search, replacement)
	const current = readVirtual(changeset, root, file)
	checkUnique(current, file, search)
	checkSvg(file, replaceOnce(current, search, replacement))
	rememberBase(changeset, root, file)
	const edit = {
		id: nextId(changeset),
		path: file,
		op: 'replace',
		old: search,
		new: replacement,
		accepted: null
	}
	changeset.edits.push(edit)
	return edit
}

/**
 * Drafts a new file, or a whole-file rewrite.
 *
 * @param {Object} changeset - Changeset (modified)
 * @param {string} root - Book folder
 * @param {{ path: string, content: string }} input - File
 * @returns {Object} - The recorded edit
 */
export function proposeFile(changeset, root, { path: file, content }) {
	resolveInRoot(root, file, { write: true })
	if (typeof content !== 'string') throw new Error('content must be text')
	checkSvg(file, content)
	rememberBase(changeset, root, file)
	const edit = { id: nextId(changeset), path: file, op: 'write', content, accepted: null }
	changeset.edits.push(edit)
	return edit
}

/** Where a draft is kept, refusing ids that are not changeset ids. */
function draftPath(root, id) {
	if (!ID.test(id ?? '')) throw new Error(`Invalid changeset id: ${JSON.stringify(id)}`)
	return path.join(root, '.booksmith', 'changesets', `${id}.json`)
}

/**
 * Keeps a changeset under .booksmith/changesets, so drafts survive a browser refresh.
 *
 * @param {string} root - Book folder
 * @param {Object} changeset - Changeset
 */
export function saveDraft(root, changeset) {
	const file = draftPath(root, changeset.id)
	fs.mkdirSync(path.dirname(file), { recursive: true })
	fs.writeFileSync(file, `${JSON.stringify(changeset, null, 2)}\n`)
}

/**
 * Reads a kept changeset.
 *
 * @param {string} root - Book folder
 * @param {string} id - Changeset id
 * @returns {Object} - Changeset
 */
export function loadDraft(root, id) {
	return JSON.parse(fs.readFileSync(draftPath(root, id), 'utf8'))
}
