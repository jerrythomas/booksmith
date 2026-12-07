/**
 * The review packet: a book's annotations grouped by page and section, as JSON (machine input,
 * e.g. for M4's AI editing) or Markdown (to read, paste into a chat, or attach to a pull request).
 * The JSON form is lossless and carries no timestamp of its own, so reading a packet back and
 * writing it again gives the same bytes.
 */
import { createRenderer } from '../render/pipeline.js'

const tidy = (text) => text.replace(/\s+/g, ' ')

/** Roots of threads (and replies whose thread is unknown), with their replies attached. */
function threads(annotations) {
	const ids = new Set(annotations.map((annotation) => annotation.id))
	const isReply = (annotation) => annotation.thread !== annotation.id && ids.has(annotation.thread)
	const replies = annotations.filter(isReply)
	return annotations
		.filter((annotation) => !isReply(annotation))
		.map((root) => ({ root, replies: replies.filter((reply) => reply.thread === root.id) }))
}

const byCreation = (a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id)

/** One packet entry. */
function entry({ root, replies }) {
	const { quote, svg } = root.target
	return {
		id: root.id,
		kind: root.kind,
		status: root.status,
		author: root.author,
		created: root.created,
		orphaned: root.orphaned,
		quote: quote
			? {
					prefix: tidy(quote.prefix).trimStart(),
					exact: quote.exact,
					suffix: tidy(quote.suffix).trimEnd()
				}
			: null,
		svg: svg ?? null,
		body: root.body,
		replacement: root.replacement ?? null,
		replies: [...replies].sort(byCreation).map((reply) => ({
			id: reply.id,
			author: reply.author,
			created: reply.created,
			body: reply.body
		}))
	}
}

/** The section an annotation belongs to now (its anchor's), or where it was when orphaned. */
const sectionOf = (annotation) =>
	(annotation.anchor ? annotation.anchor.heading : annotation.target.heading) ?? null

/** One page of the packet: its sections in page order, each with its entries. */
function page(item, headings, pageThreads) {
	const order = [null, ...headings.map((heading) => heading.id)]
	const titles = new Map(headings.map((heading) => [heading.id, heading.text]))
	const groups = new Map()
	for (const thread of pageThreads) {
		const heading = sectionOf(thread.root)
		groups.set(heading, [...(groups.get(heading) ?? []), thread])
	}
	const rank = (heading) => (order.includes(heading) ? order.indexOf(heading) : order.length)
	const sections = [...groups.keys()]
		.sort((a, b) => rank(a) - rank(b))
		.map((heading) => ({
			heading,
			title: heading === null ? item.title : (titles.get(heading) ?? heading),
			entries: groups
				.get(heading)
				.sort((a, b) => byCreation(a.root, b.root))
				.map(entry)
		}))
	return { content: item.id, source: item.file, title: item.title, sections }
}

/** Number of entries across the pages. */
const entryCount = (pages) =>
	pages.flatMap((p) => p.sections).reduce((total, section) => total + section.entries.length, 0)

/**
 * Builds the review packet.
 *
 * @param {Object} book - Loaded book (pages give the order, titles and sources)
 * @param {Array<Object>} annotations - Resolved annotations (see resolve.js)
 * @param {{ status?: string|null }} [options] - Only threads whose first annotation has this status
 * @returns {Object} - Packet: `{ v, book, status, count, pages: [{ content, source, title,
 *   sections: [{ heading, title, entries }] }] }`
 */
export function buildPacket(book, annotations, options = {}) {
	const status = options.status || null
	const renderer = createRenderer({ target: 'site', book, mermaid: { command: null } })
	const wanted = threads(annotations).filter((thread) => !status || thread.root.status === status)
	const pages = book.contents
		.map((item) => [item, wanted.filter((thread) => thread.root.target.content === item.id)])
		.filter(([, pageThreads]) => pageThreads.length)
		.map(([item, pageThreads]) => page(item, renderer.render(item).headings, pageThreads))
	return { v: 1, book: book.metadata.title, status, count: entryCount(pages), pages }
}

/**
 * A packet as JSON text.
 *
 * @param {Object} packet - Review packet
 * @returns {string} - Indented JSON ending in a newline
 */
export function packetJson(packet) {
	return `${JSON.stringify(packet, null, 2)}\n`
}

/**
 * Reads a packet written by packetJson.
 *
 * @param {string} json - Packet JSON
 * @returns {Object} - Review packet
 */
export function readPacket(json) {
	const packet = JSON.parse(json)
	if (packet?.v !== 1 || !Array.isArray(packet.pages))
		throw new Error('Not a version 1 review packet')
	return packet
}

/** The quoted context of an entry as a Markdown block quote line. */
function quoteLine(item) {
	if (item.quote) return `> ${item.quote.prefix}**${tidy(item.quote.exact)}**${item.quote.suffix}`
	const what = item.svg.text ?? item.svg.elementId ?? item.svg.source
	return `> Diagram "${item.svg.label ?? ''}": **${what}**`
}

/** The Markdown for one entry. */
function entryMarkdown(item, showStatus) {
	const flags = [
		showStatus ? ` (${item.status})` : '',
		item.orphaned ? ' — orphaned: its text is no longer in the page' : ''
	]
	const lines = [
		`#### R-${item.id} ${item.kind} — ${item.author}${flags.join('')}`,
		'',
		quoteLine(item),
		'',
		item.body.trim()
	]
	if (item.replacement !== null) lines.push('', `Suggested: "${item.replacement}"`)
	if (item.replies.length) {
		lines.push(
			'',
			'Replies:',
			...item.replies.map((reply) => `- ${reply.author}: ${tidy(reply.body).trim()}`)
		)
	}
	return lines.join('\n')
}

/**
 * A packet as Markdown: a level-2 heading per page, level-3 per section, level-4 per annotation.
 *
 * @param {Object} packet - Review packet
 * @returns {string} - Markdown
 */
export function packetMarkdown(packet) {
	const summary = packet.status ? `${packet.count} ${packet.status}` : `${packet.count} annotations`
	const blocks = [`# Review packet — ${packet.book} (${summary})`]
	for (const p of packet.pages) {
		blocks.push(`## ${p.title} (${p.source})`)
		for (const section of p.sections) {
			blocks.push(
				section.heading === null
					? `### ${section.title}`
					: `### ${section.title} (#${section.heading})`
			)
			blocks.push(...section.entries.map((item) => entryMarkdown(item, !packet.status)))
		}
	}
	return `${blocks.join('\n\n')}\n`
}
