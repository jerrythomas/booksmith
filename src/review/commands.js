/**
 * `booksmith review export` and `booksmith review list`: the text they produce, built from the
 * book's resolved annotations.
 */
import { resolveAnnotations } from './resolve.js'
import { buildPacket, packetJson, packetMarkdown } from './packet.js'
import { STATUSES } from './store.js'

const FORMATS = { md: packetMarkdown, json: packetJson }

/** Throws on an unknown --status or --format. */
function checkOptions({ status, format }) {
	if (status && !STATUSES.includes(status)) {
		throw new Error(`Unknown status: ${status} (use open, resolved or wontfix)`)
	}
	if (!FORMATS[format]) throw new Error(`Unknown packet format: ${format} (use md or json)`)
}

/**
 * The review packet for a book folder.
 *
 * @param {string} folder - Book folder
 * @param {{ status?: string, format?: string }} options - Status filter and format (md or json)
 * @returns {Promise<{ text: string, count: number }>} - Packet text and number of entries
 */
export async function exportPacket(folder, { status, format = 'md' } = {}) {
	checkOptions({ status, format })
	const { book, annotations } = await resolveAnnotations(folder)
	const packet = buildPacket(book, annotations, { status })
	return { text: FORMATS[format](packet), count: packet.count }
}

/** "Page › Section" for a list line. */
const place = (page, section) =>
	section.heading === null ? page.title : `${page.title} › ${section.title}`

/** One list line: short id, status, kind, orphaned marker, place, start of the body. */
function line(page, section, entry) {
	const body = entry.body.replace(/\s+/g, ' ').trim()
	return [
		entry.id.slice(-8),
		entry.status.padEnd(8),
		entry.kind.padEnd(10),
		(entry.orphaned ? 'orphaned' : '').padEnd(8),
		place(page, section),
		body.length > 60 ? `${body.slice(0, 59)}…` : body
	].join('  ')
}

/** "4 annotations: 3 open, 1 resolved, 1 orphaned" */
function totals(entries) {
	const counts = STATUSES.map((status) => [
		status,
		entries.filter((e) => e.status === status).length
	])
	const orphaned = entries.filter((entry) => entry.orphaned).length
	const parts = [...counts, ['orphaned', orphaned]]
		.filter(([, n]) => n > 0)
		.map(([name, n]) => `${n} ${name}`)
	return `${entries.length} annotations: ${parts.join(', ')}`
}

/**
 * One line per annotation thread (orphans marked), then totals.
 *
 * @param {string} folder - Book folder
 * @returns {Promise<string[]>} - Lines to print
 */
export async function listAnnotations(folder) {
	const { book, annotations } = await resolveAnnotations(folder)
	const packet = buildPacket(book, annotations)
	if (!packet.count) return ['No annotations yet']
	const rows = packet.pages.flatMap((page) =>
		page.sections.flatMap((section) => section.entries.map((entry) => ({ page, section, entry })))
	)
	return [
		...rows.map((row) => line(row.page, row.section, row.entry)),
		totals(rows.map((row) => row.entry))
	]
}
