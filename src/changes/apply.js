/**
 * Reviewing and saving changesets. Saving checks that every kept edit still applies and that no
 * file changed since the draft, backs up the originals to .booksmith/history/<id>/, writes each
 * file through a temporary file and a rename, then resolves the linked annotations; with `git`
 * it commits exactly the files it wrote (never pushing). Undo restores the originals.
 */
import fs from 'fs'
import path from 'path'
import { execFileSync } from 'child_process'
import { draftFile, hashText, loadDraft, saveDraft } from './changeset.js'
import { resolveInRoot } from '../utils/paths.js'
import { checkSvg, UnsafeSvgError } from './svg.js'

/** A save or undo refused for a reason the person can act on (conflict, stale edit, unsafe SVG). */
export class SaveRefused extends Error {
	constructor(message) {
		super(message)
		this.name = 'SaveRefused'
	}
}

export { UnsafeSvgError }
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
			throw new SaveRefused(
				`Edit ${failed[0]} to ${file} no longer applies after an earlier edit was rejected; reject it too or revise the draft`
			)
		}
		checkSvg(file, content)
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
		throw new SaveRefused(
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

/** Who is acting and when, with defaults. */
const actor = ({ author = 'anonymous', now = new Date() } = {}) => ({ author, now })

/** Appends a status to each annotation the changeset addresses. */
function setAnnotationStatus(changeset, root, { status, author, now }) {
	const wanted = new Set(changeset.resolves)
	const { annotations } = readAnnotations(root)
	for (const annotation of annotations.filter((a) => wanted.has(a.id))) {
		const record = {
			v: 1,
			id: annotation.id,
			op: 'status',
			status,
			author,
			created: now.toISOString()
		}
		appendRecord(root, record, annotation.target.content)
	}
}

const git = (root, args) =>
	execFileSync('git', args, {
		cwd: root,
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'pipe']
	}).trim()

/** Throws unless the book is inside a git work tree. */
function checkGit(root) {
	try {
		if (git(root, ['rev-parse', '--is-inside-work-tree']) === 'true') return
	} catch {
		// fall through to the error below
	}
	throw new Error(`${root} is not inside a git repository; save without --git or run git init`)
}

/** Commits exactly the written files (other staged work stays staged), returning the commit. */
function commitFiles(changeset, root, files) {
	const paths = files.map(({ file }) => file)
	const message = `docs: ${changeset.summary || 'apply changeset'}\n\nChangeset: ${changeset.id}`
	git(root, ['add', '--', ...paths])
	git(root, ['commit', '--quiet', '--only', '-m', message, '--', ...paths])
	return git(root, ['rev-parse', 'HEAD'])
}

/** Records the save on the changeset: when, the hash of each written file, and the commit. */
function markSaved(changeset, files, now, commit) {
	Object.assign(changeset, {
		status: 'saved',
		saved: now.toISOString(),
		written: Object.fromEntries(files.map(({ file, content }) => [file, hashText(content)])),
		...(commit && { commit })
	})
}

/** Throws unless the changeset is a draft and, for a git save, the book is in a repository. */
function checkSavable(changeset, root, options) {
	if (changeset.status !== 'draft')
		throw new SaveRefused(`${changeset.id} is already ${changeset.status}`)
	if (options.git) checkGit(root)
}

/**
 * Saves a draft changeset into the book.
 *
 * @param {Object} changeset - Draft changeset (marked saved)
 * @param {string} root - Book folder
 * @param {{ author?: string, now?: Date, git?: boolean }} [options] - Who saved it (for resolved
 *   annotations), and whether to commit the written files
 * @returns {{ written: string[], commit?: string }} - Book-relative paths written, and the commit
 */
export function saveChangeset(changeset, root, options = {}) {
	const who = actor(options)
	checkSavable(changeset, root, options)
	const files = finalFiles(changeset, root)
	checkConflicts(changeset, files)
	backUp(changeset, root, files)
	writeAll(files)
	setAnnotationStatus(changeset, root, { status: 'resolved', ...who })
	const commit = options.git ? commitFiles(changeset, root, files) : null
	markSaved(changeset, files, who.now, commit)
	saveDraft(root, changeset)
	return { written: files.map(({ file }) => file), ...(commit && { commit }) }
}

/** Refuses an undo when a saved file was edited afterwards. */
function checkUnchangedSinceSave(changeset, root) {
	const changed = Object.entries(changeset.written)
		.filter(([file, hash]) => currentHash(resolveInRoot(root, file, { write: true })) !== hash)
		.map(([file]) => file)
	if (changed.length) {
		throw new SaveRefused(
			`These files changed since the save: ${changed.join(', ')}. Undo them by hand.`
		)
	}
}

/** Puts one file back as it was before the save: its original bytes, or gone if it was new. */
function restore(root, history, file, existed) {
	const full = resolveInRoot(root, file, { write: true })
	if (!existed) {
		fs.rmSync(full, { force: true })
		return
	}
	// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal -- file was checked by resolveInRoot
	writeAll([{ full, content: fs.readFileSync(path.join(history, 'files', file)) }])
}

/**
 * Undoes a saved changeset: restores the originals byte for byte, removes the files it created
 * and reopens the annotations it resolved. Refuses when a file was edited after the save.
 *
 * @param {string} root - Book folder
 * @param {string} id - Changeset id
 * @param {{ author?: string, now?: Date }} [options] - Who undid it
 * @returns {{ restored: string[] }} - Book-relative paths restored or removed
 */
export function undoChangeset(root, id, options = {}) {
	const who = actor(options)
	const changeset = loadDraft(root, id)
	if (changeset.status !== 'saved') throw new SaveRefused(`${id} is ${changeset.status}, not saved`)
	checkUnchangedSinceSave(changeset, root)
	const history = path.join(root, '.booksmith', 'history', id)
	const manifest = JSON.parse(fs.readFileSync(path.join(history, 'manifest.json'), 'utf8'))
	for (const [file, { existed }] of Object.entries(manifest.files))
		restore(root, history, file, existed)
	setAnnotationStatus(changeset, root, { status: 'open', ...who })
	Object.assign(changeset, { status: 'undone', undone: who.now.toISOString() })
	saveDraft(root, changeset)
	return { restored: Object.keys(manifest.files) }
}
