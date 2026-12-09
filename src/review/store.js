/**
 * Annotation storage: one append-only JSONL file per page at
 * `<book>/.booksmith/annotations/<contentId>.jsonl`. Every record carries schema version 1.
 * New annotations (and replies) are records with a `kind`; later changes are records with an
 * `op` for the same id, so the file merges cleanly and keeps its history.
 */
import fs from 'fs'
import path from 'path'
import { ulid } from './ulid.js'

export const KINDS = ['comment', 'suggestion', 'question', 'note']
export const STATUSES = ['open', 'resolved', 'wontfix']
const ROOT = path.join('.booksmith', 'annotations')
const SAFE_SEGMENT = /^(?!\.{1,2}$)[^/\\\0]+$/

/**
 * The annotation file for a page, refusing ids that could point outside the book.
 *
 * @param {string} book - Book folder
 * @param {string} content - Content id (path without extension, `/`-separated)
 * @returns {string} - Absolute file path
 */
export function annotationFile(book, content) {
	const segments = typeof content === 'string' ? content.split('/') : []
	if (!segments.length || !segments.every((segment) => SAFE_SEGMENT.test(segment))) {
		throw new Error(`Invalid content id: ${JSON.stringify(content)}`)
	}
	// Each segment was checked above, so the joined path stays under the annotations folder.
	// nosemgrep: javascript.lang.security.audit.path-traversal.path-join-resolve-traversal.path-join-resolve-traversal
	return `${path.join(book, ROOT, ...segments)}.jsonl`
}

/** Throws unless the kind is known and the body has text. */
function checkContent(kind, body) {
	if (!KINDS.includes(kind)) throw new Error(`Unknown annotation kind: ${kind}`)
	if (typeof body !== 'string' || !body.trim()) throw new Error('An annotation needs a body')
}

/**
 * A new annotation (or reply, when `thread` names the first annotation of a thread).
 *
 * @param {Object} input - Annotation fields
 * @param {Object} input.target - Anchor: content, heading, quote, position, svg
 * @param {string} input.kind - comment | suggestion | question | note
 * @param {string} input.body - Markdown text
 * @param {string} input.author - Who wrote it
 * @param {string} [input.replacement] - Suggested replacement for the quoted text
 * @param {string} [input.thread] - Thread id when this is a reply
 * @param {Date} [input.now] - Creation time
 * @returns {Object} - Schema-1 record
 */
export function createRecord({
	target,
	kind,
	body,
	author,
	replacement,
	thread,
	now = new Date()
}) {
	checkContent(kind, body)
	const id = ulid(now.getTime())
	return {
		v: 1,
		id,
		thread: thread ?? id,
		created: now.toISOString(),
		author,
		kind,
		status: 'open',
		target,
		body,
		...(replacement === undefined ? {} : { replacement })
	}
}

/**
 * Appends one record to its page's file.
 *
 * @param {string} book - Book folder
 * @param {Object} record - Record to append (its target, or `content`, names the page)
 * @param {string} [content] - Page, for update records that carry no target
 * @returns {Object} - The record
 */
export function appendRecord(book, record, content = record.target?.content) {
	const file = annotationFile(book, content)
	fs.mkdirSync(path.dirname(file), { recursive: true })
	fs.appendFileSync(file, `${JSON.stringify(record)}\n`)
	return record
}

const isRecord = (value) =>
	value !== null && typeof value === 'object' && value.v === 1 && typeof value.id === 'string'

/** Parses one line, or returns null when it is not a record. */
function parseLine(line) {
	try {
		const value = JSON.parse(line)
		return isRecord(value) ? value : null
	} catch {
		return null
	}
}

/**
 * Every record in a page's file, in file order, with a warning for each unreadable line
 * (a merge conflict, a truncated write) rather than dropping it silently.
 *
 * @param {string} book - Book folder
 * @param {string} content - Content id
 * @returns {{ records: Array<Object>, warnings: Array<string> }} - Records and warnings
 */
export function readRecords(book, content) {
	const file = annotationFile(book, content)
	if (!fs.existsSync(file)) return { records: [], warnings: [] }
	const records = []
	const warnings = []
	const relative = path.relative(book, file).split(path.sep).join('/')
	fs.readFileSync(file, 'utf8')
		.split('\n')
		.forEach((line, index) => {
			if (!line.trim()) return
			const record = parseLine(line)
			if (record) records.push(record)
			else warnings.push(`${relative}:${index + 1} is not a valid annotation record`)
		})
	return { records, warnings }
}

const UPDATES = {
	status: (annotation, op) => STATUSES.includes(op.status) && { status: op.status },
	edit: (annotation, op) => ({
		...(typeof op.body === 'string' && op.body.trim() ? { body: op.body } : {}),
		...(op.replacement !== undefined ? { replacement: op.replacement } : {})
	})
}

/** Starts an annotation from a creation record (a repeated id keeps the first). */
function start(annotations, record) {
	if (!annotations.has(record.id)) {
		annotations.set(record.id, { ...record, updated: record.created, history: 1 })
	}
}

/** Applies an update record, ignoring unknown ids, operations and values. */
function update(annotations, record) {
	const annotation = annotations.get(record.id)
	const change = annotation && UPDATES[record.op]?.(annotation, record)
	if (!change) return
	annotations.set(record.id, {
		...annotation,
		...change,
		updated: record.created ?? annotation.updated,
		history: annotation.history + 1
	})
}

/**
 * Folds records into annotations: creation records start an annotation, `op` records update it
 * in order (the latest wins). Updates for unknown ids or with invalid values are ignored.
 *
 * @param {Array<Object>} records - Records in file order
 * @returns {Array<Object>} - Annotations in creation order, with `updated` and `history`
 */
export function foldRecords(records) {
	const annotations = new Map()
	for (const record of records) (record.op ? update : start)(annotations, record)
	return [...annotations.values()]
}

/** Content ids of every annotation file under the book. */
function annotatedPages(book) {
	const root = path.join(book, ROOT)
	if (!fs.existsSync(root)) return []
	return fs
		.readdirSync(root, { recursive: true })
		.filter((file) => file.endsWith('.jsonl'))
		.map((file) => file.slice(0, -'.jsonl'.length).split(path.sep).join('/'))
		.sort()
}

/**
 * Every annotation in the book, page by page.
 *
 * @param {string} book - Book folder
 * @returns {{ annotations: Array<Object>, warnings: Array<string> }} - Annotations and warnings
 */
export function readAnnotations(book) {
	const annotations = []
	const warnings = []
	for (const content of annotatedPages(book)) {
		const page = readRecords(book, content)
		annotations.push(...foldRecords(page.records))
		warnings.push(...page.warnings)
	}
	return { annotations, warnings }
}
