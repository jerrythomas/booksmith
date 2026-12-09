/**
 * `booksmith changes list|show|undo`: the text they print, from the changesets kept under
 * .booksmith/changesets.
 */
import fs from 'fs'
import path from 'path'
import { loadDraft } from './changeset.js'
import { undoChangeset } from './apply.js'

const DECISIONS = { true: 'accepted', false: 'rejected', null: 'undecided' }
const MAX_LINES = 20

/** Every kept changeset, oldest first (ids sort by creation time). */
function allChangesets(root) {
	const folder = path.join(root, '.booksmith', 'changesets')
	if (!fs.existsSync(folder)) return []
	return fs
		.readdirSync(folder)
		.filter((file) => file.endsWith('.json'))
		.sort()
		.map((file) => loadDraft(root, file.slice(0, -'.json'.length)))
}

const plural = (count) => `${count} ${count === 1 ? 'edit' : 'edits'}`

/**
 * One line per changeset: id, status, edit count, summary.
 *
 * @param {string} root - Book folder
 * @returns {string[]} - Lines
 */
export function listChanges(root) {
	const changesets = allChangesets(root)
	if (!changesets.length) return ['No changesets yet']
	const width = Math.max(...changesets.map((c) => c.status.length))
	return changesets.map(
		(c) => `${c.id}  ${c.status.padEnd(width)}  ${plural(c.edits.length).padEnd(7)}  ${c.summary}`
	)
}

/** Lines prefixed with a marker, cut after MAX_LINES. */
function marked(marker, text) {
	const lines = text.replace(/\n$/, '').split('\n')
	const shown = lines.slice(0, MAX_LINES).map((line) => `${marker} ${line}`)
	return lines.length > MAX_LINES ? [...shown, `  … ${lines.length - MAX_LINES} more lines`] : shown
}

/** The lines describing one edit. */
function editLines(edit) {
	const decision = DECISIONS[String(edit.accepted)]
	if (edit.op === 'write') {
		return [`Edit ${edit.id} · new file ${edit.path} · ${decision}`, ...marked('+', edit.content)]
	}
	return [
		`Edit ${edit.id} · replace in ${edit.path} · ${decision}`,
		...marked('-', edit.old),
		...marked('+', edit.new)
	]
}

/** Loads a changeset, with a plain message when it does not exist. */
function find(root, id) {
	const changeset = allChangesets(root).find((c) => c.id === id)
	if (!changeset) throw new Error(`No changeset ${id}`)
	return changeset
}

/**
 * A changeset's summary and each edit with its decision and what it changes.
 *
 * @param {string} root - Book folder
 * @param {string} id - Changeset id
 * @returns {string[]} - Lines
 */
export function showChange(root, id) {
	const changeset = find(root, id)
	const header = `${changeset.id} · ${changeset.status} · ${changeset.summary}`
	return [header, ...changeset.edits.flatMap((edit) => ['', ...editLines(edit)])]
}

/**
 * Undoes a saved changeset.
 *
 * @param {string} root - Book folder
 * @param {string} id - Changeset id
 * @returns {string} - What was restored
 */
export function undoChange(root, id) {
	find(root, id)
	const { restored } = undoChangeset(root, id)
	return `Undid ${id}: restored ${restored.join(', ')}`
}
