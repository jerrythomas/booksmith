/**
 * Annotation anchors (after the W3C Web Annotation text quote and position selectors), scoped to a
 * page section. Pure: works on `{ heading, text }` sections from ./sections.js in Node and in the
 * browser. A target is found again by, in order: the exact quote in its own section, the exact
 * quote anywhere on the page when that is unambiguous, a fuzzy match of a lightly edited quote in
 * its own section whose surroundings are still close on both sides; otherwise it is orphaned
 * (null). Fuzzy matching never crosses sections and needs both neighbours, so deleted text is orphaned
 * rather than re-attached to similar wording nearby (a neighbouring list item, say).
 */
import DiffMatchPatch from 'diff-match-patch'
import { CONTEXT } from './selector.js'

export { createSelector } from './selector.js'

/** Most edits, as a share of its length, a quote or its recorded context may have had. */
const FUZZY_THRESHOLD = 0.3

/** Number of characters two strings share at their ends (`fromEnd`) or starts. */
function shared(a, b, fromEnd) {
	let count = 0
	const length = Math.min(a.length, b.length)
	while (count < length) {
		const i = fromEnd ? a.length - 1 - count : count
		const j = fromEnd ? b.length - 1 - count : count
		if (a[i] !== b[j]) break
		count++
	}
	return count
}

/** How well an occurrence's surroundings match the recorded prefix and suffix. */
function contextScore(text, start, end, quote) {
	const before = text.slice(Math.max(0, start - CONTEXT), start)
	const after = text.slice(end, end + CONTEXT)
	return shared(before, quote.prefix, true) + shared(after, quote.suffix, false)
}

/** Every occurrence of the exact quote in the given sections, scored by context. */
function occurrences(sections, target) {
	const { exact } = target.quote
	const found = []
	for (const section of sections) {
		for (let at = section.text.indexOf(exact); at >= 0; at = section.text.indexOf(exact, at + 1)) {
			const end = at + exact.length
			found.push({
				heading: section.heading,
				start: at,
				end,
				score: contextScore(section.text, at, end, target.quote),
				distance: Math.abs(at - (target.position?.start ?? 0))
			})
		}
	}
	return found.sort((a, b) => b.score - a.score || a.distance - b.distance)
}

const result = (match, method) =>
	match && { heading: match.heading, start: match.start, end: match.end, method }

/** The best exact occurrence in the target's own section. */
function inSection(target, sections) {
	const own = sections.filter((section) => section.heading === target.heading)
	return result(occurrences(own, target)[0], 'exact')
}

/** The exact quote elsewhere on the page, when one occurrence is unique or clearly best. */
function onPage(target, sections) {
	const [best, next] = occurrences(sections, target)
	if (!best || (next && next.score === best.score)) return null
	return result(best, 'page')
}

/** Whether `current` is within the fuzzy threshold of the `recorded` context. */
function close(recorded, current, dmp) {
	return dmp.diff_levenshtein(dmp.diff_main(recorded, current)) <= recorded.length * FUZZY_THRESHOLD
}

/**
 * Whether the text either side of a match is still, as a whole, close to the recorded prefix and
 * suffix. A shared word ending is not enough: a deleted list item's sibling often ends alike.
 */
function neighboursAgree(text, { start, end }, quote, dmp) {
	const before = text.slice(Math.max(0, start - quote.prefix.length), start)
	const after = text.slice(end, end + quote.suffix.length)
	return close(quote.prefix, before, dmp) && close(quote.suffix, after, dmp)
}

/** Where a lightly edited quote ends, given where it starts (diff against the quote). */
function fuzzyEnd(text, start, exact, dmp) {
	const window = text.slice(start, start + Math.ceil(exact.length * (1 + FUZZY_THRESHOLD)))
	// map the quote's last character (its end would fall after any trailing insertion)
	return start + dmp.diff_xIndex(dmp.diff_main(exact, window), exact.length - 1) + 1
}

/** Where a lightly edited quote starts (bitap search near its old position), or -1. */
function fuzzyStart(text, target, dmp) {
	const guess = Math.min(target.position?.start ?? 0, text.length)
	return dmp.match_main(text, target.quote.exact.slice(0, dmp.Match_MaxBits), guess)
}

/** A lightly edited quote: bitap search for its start, then a diff to find where it ends. */
function fuzzyIn(section, target, dmp) {
	const { exact } = target.quote
	const start = fuzzyStart(section.text, target, dmp)
	if (start < 0) return null
	const end = fuzzyEnd(section.text, start, exact, dmp)
	const similar = close(exact, section.text.slice(start, end), dmp)
	return similar && neighboursAgree(section.text, { start, end }, target.quote, dmp)
		? { heading: section.heading, start, end }
		: null
}

/** A lightly edited quote in the target's own section. */
function fuzzy(target, sections) {
	const dmp = new DiffMatchPatch()
	dmp.Match_Threshold = FUZZY_THRESHOLD
	dmp.Match_Distance = 100000
	const own = sections.find((section) => section.heading === target.heading)
	return own ? result(fuzzyIn(own, target, dmp), 'fuzzy') : null
}

const hasQuote = (target) => Boolean(target && target.quote && target.quote.exact)

/**
 * Where a target's quote is now, or null when it cannot be found (the annotation is orphaned).
 *
 * @param {{ heading: string|null, quote: Object, position?: Object }} target - Stored anchor
 * @param {Array<{ heading: string|null, text: string }>} sections - The page's current sections
 * @returns {{ heading: string|null, start: number, end: number, method: string }|null} - Location
 */
export function resolveAnchor(target, sections) {
	if (!hasQuote(target)) return null
	return inSection(target, sections) ?? onPage(target, sections) ?? fuzzy(target, sections)
}
