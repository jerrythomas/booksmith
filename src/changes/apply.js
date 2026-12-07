/**
 * Reviewing and saving changesets. Saving checks that every kept edit still applies and that no
 * file changed since the draft, backs up the originals to .booksmith/history/<id>/, writes each
 * file through a temporary file and a rename, then resolves the linked annotations.
 */
import fs from 'fs'
import path from 'path'
import { draftFile, hashText, saveDraft } from './changeset.js'
import { resolveInRoot } from '../utils/paths.js'
import { appendRecord, readAnnotations } from '../review/store.js'

/**
 * Accepts (true), rejects (false) or undecides (null) one edit.
 *
 * @param {Object} changeset - Changeset (modified)
 * @param {number} id - Edit id
 * @param {boolean|null} accepted - Decision
 * @returns {Object} - The edit
 */
export function decide(changeset, id, accepted) {
	const edit = changeset.edits.find((candidate) => candidate.id === id)
	if (!edit) throw new Error(`No edit ${id} in ${changeset.id}`)
	edit.accepted = accepted
	return edit
}

/** The text each kept file will have, refusing edits that no longer apply. */
function finalFiles(changeset, root) {
	const touched = new Set(
		changeset.edits.filter((edit) => edit.accepted !== false).map((edit) => edit.path)
	)
	return [...touched].map((file) => {
		const { content, failed } = draftFile(changeset, root, file)
		if (failed.length) {
			throw new Error(
				`Edit ${failed[0]} to ${file} no longer applies after an earlier edit was rejected; reject it too or revise the draft`
			)
		}
		return { file, full: resolveInRoot(root, file, { write: true }), content }
	})
}

/** Hash of a file as it is now, or null when it does not exist. */
const currentHash = (full) => (fs.existsSync(full) ? hashText(fs.readFileSync(full, 'utf8')) : null)

/** Refuses the save when any file differs from what the draft was based on. */
function checkConflicts(changeset, files) {
	const changed = files.filter(({ file, full }) => currentHash(full) !== changeset.base[file])
	if (changed.length) {
		const names = changed.map(({ file }) => file).join(', ')
		throw new Error(
			`These files changed since the draft: ${names}. Revise the draft against the current text.`
		)
	}
}

/** Copies the originals (and which files are new) to .booksmith/history/<id>/. */
function backUp(changeset, root, files) {
	const history = path.join(root, '.booksmith', 'history', changeset.id)
	const manifest = { id: changeset.id, files: {} }
	for (const { file, full } of files) {
		const existed = fs.existsSync(full)
		manifest.files[file] = { existed }
		if (!existed) continue
		// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- file was checked by resolveInRoot
		const copy = path.join(history, 'files', file)
		fs.mkdirSync(path.dirname(copy), { recursive: true })
		fs.copyFileSync(full, copy)
	}
	fs.mkdirSync(history, { recursive: true })
	fs.writeFileSync(path.join(history, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
}

/** Writes every file to a temporary sibling first, then renames them all into place. */
function writeAll(files) {
	const staged = files.map(({ full, content }) => {
		fs.mkdirSync(path.dirname(full), { recursive: true })
		const temporary = `${full}.${process.pid}.booksmith.tmp`
		fs.writeFileSync(temporary, content)
		return { temporary, full }
	})
	for (const { temporary, full } of staged) fs.renameSync(temporary, full)
}

/** Appends a `resolved` status to each annotation the changeset addresses. */
function resolveAnnotations(changeset, root, author, now) {
	const wanted = new Set(changeset.resolves)
	const { annotations } = readAnnotations(root)
	for (const annotation of annotations.filter((a) => wanted.has(a.id))) {
		appendRecord(
			root,
			{
				v: 1,
				id: annotation.id,
				op: 'status',
				status: 'resolved',
				author,
				created: now.toISOString()
			},
			annotation.target.content
		)
	}
}

/**
 * Saves a draft changeset into the book.
 *
 * @param {Object} changeset - Draft changeset (marked saved)
 * @param {string} root - Book folder
 * @param {{ author?: string, now?: Date }} [options] - Who saved it (for resolved annotations)
 * @returns {{ written: string[] }} - Book-relative paths written
 */
export function saveChangeset(changeset, root, { author = 'anonymous', now = new Date() } = {}) {
	if (changeset.status !== 'draft')
		throw new Error(`${changeset.id} is already ${changeset.status}`)
	const files = finalFiles(changeset, root)
	checkConflicts(changeset, files)
	backUp(changeset, root, files)
	writeAll(files)
	resolveAnnotations(changeset, root, author, now)
	changeset.status = 'saved'
	changeset.saved = now.toISOString()
	saveDraft(root, changeset)
	return { written: files.map(({ file }) => file) }
}
