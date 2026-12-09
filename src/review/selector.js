/**
 * Creating an anchor selector from a selection. Kept apart from anchor.js so the browser bundle can
 * create selectors without the fuzzy matcher.
 */

/** Characters of surrounding text recorded on each side of a quote. */
export const CONTEXT = 32

/**
 * A selector for the text between `start` and `end` of a section.
 *
 * @param {{ heading: string|null, text: string }} section - Section the selection is in
 * @param {number} start - Offset of the first selected character
 * @param {number} end - Offset after the last selected character
 * @returns {{ heading: string|null, quote: Object, position: Object }} - Anchor target fields
 */
export function createSelector(section, start, end) {
	const { text } = section
	return {
		heading: section.heading,
		quote: {
			exact: text.slice(start, end),
			prefix: text.slice(Math.max(0, start - CONTEXT), start),
			suffix: text.slice(end, end + CONTEXT)
		},
		position: { start, end }
	}
}
