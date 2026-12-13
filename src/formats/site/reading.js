/**
 * Reading settings: theme, layout, text size, line width and face. A reader's choices are kept in
 * localStorage (only what they chose), the book may set defaults (`config.reading` in book.json),
 * and anything stored is validated field by field before use. Plain functions with no browser
 * globals, so the site builder and the pre-paint script can share them.
 */

export const READING_KEY = 'booksmith-reading'
/** Where the earlier light/dark toggle kept its choice (see theme-key.js). */
const LEGACY_THEME_KEY = 'booksmith-theme'

/** Allowed values of each setting; the first is the default (theme: see readSettings). */
export const READING_OPTIONS = {
	theme: ['light', 'sepia', 'dark'],
	layout: ['scroll', 'page', 'spread'],
	size: [3, 1, 2, 4, 5],
	measure: ['medium', 'narrow', 'wide'],
	face: ['sans', 'serif']
}

/**
 * The valid settings among some choices, unknown keys and invalid values left out.
 *
 * @param {unknown} choices - Stored or configured choices
 * @returns {Object} - Valid choices only
 */
export function validChoices(choices) {
	if (!choices || typeof choices !== 'object' || Array.isArray(choices)) return {}
	return Object.fromEntries(
		Object.entries(READING_OPTIONS)
			.filter(([key, allowed]) => allowed.includes(choices[key]))
			.map(([key]) => [key, choices[key]])
	)
}

/** A book's reading defaults from its config, validated. */
export const bookReading = (reading) => validChoices(reading)

/** Parsed JSON from storage, or null when missing, unreadable or blocked. */
function storedJson(storage, key) {
	try {
		return JSON.parse(storage.getItem(key) ?? 'null')
	} catch {
		return null
	}
}

/** The reader's own choices, including a dark-mode choice made before reading settings existed. */
function readerChoices(storage) {
	const choices = validChoices(storedJson(storage, READING_KEY))
	if (choices.theme) return choices
	const legacy = storedJson(storage, LEGACY_THEME_KEY)?.mode
	return legacy === 'dark' || legacy === 'light' ? { ...choices, theme: legacy } : choices
}

/**
 * The settings in effect: the reader's choices, else the book's defaults, else the built-in
 * defaults (the theme following the system's light or dark preference).
 *
 * @param {{ storage: Storage, book?: Object, systemDark?: boolean }} sources - Where choices come
 *   from
 * @returns {{ theme: string, layout: string, size: number, measure: string, face: string }} -
 *   Settings
 */
export function readSettings({ storage, book = {}, systemDark = false }) {
	const defaults = Object.fromEntries(
		Object.entries(READING_OPTIONS).map(([key, allowed]) => [key, allowed[0]])
	)
	defaults.theme = systemDark ? 'dark' : 'light'
	return { ...defaults, ...validChoices(book), ...readerChoices(storage) }
}

/**
 * Remembers a reader's choice, merged with what they chose before. Invalid values are ignored;
 * blocked storage means the choice lasts for this page only.
 *
 * @param {Storage} storage - localStorage
 * @param {Object} choice - Settings the reader just chose
 */
export function saveChoice(storage, choice) {
	const choices = { ...validChoices(storedJson(storage, READING_KEY)), ...validChoices(choice) }
	try {
		storage.setItem(READING_KEY, JSON.stringify(choices))
	} catch {
		// storage blocked
	}
}

/**
 * The `<html>` data attributes for some settings: the theme becomes Rokkit's mode and skin.
 *
 * @param {Object} settings - Settings (see readSettings)
 * @returns {Record<string, string>} - Attribute values by dataset name
 */
export function settingsAttributes({ theme, layout, size, measure, face }) {
	return {
		mode: theme === 'dark' ? 'dark' : 'light',
		skin: theme === 'sepia' ? 'sepia' : 'default',
		layout,
		size: String(size),
		measure,
		face
	}
}

/**
 * The pre-paint script's body: a function of (options, key, legacyKey) that sets the same
 * `<html>` attributes as `settingsAttributes(readSettings(…))`. It cannot import anything, so it
 * carries its own copy of the rules; spec/viewer/prepaint.spec.js checks that it agrees.
 */
const PREPAINT = `(function (options, key, legacyKey) {
	var root = document.documentElement
	function valid(choices) {
		var result = {}
		if (!choices || typeof choices !== 'object' || Array.isArray(choices)) return result
		for (var name in options) if (options[name].indexOf(choices[name]) >= 0) result[name] = choices[name]
		return result
	}
	function parsed(read) {
		try { return JSON.parse(read() || 'null') } catch (error) { return null }
	}
	function stored(name) {
		return parsed(function () { return localStorage.getItem(name) })
	}
	var book = valid(parsed(function () { return root.getAttribute('data-book-reading') }))
	var reader = valid(stored(key))
	var legacy = reader.theme ? null : (stored(legacyKey) || {}).mode
	if (legacy === 'dark' || legacy === 'light') reader.theme = legacy
	var dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
	var settings = { theme: dark ? 'dark' : 'light' }
	for (var name in options) if (name !== 'theme') settings[name] = options[name][0]
	for (var a in book) settings[a] = book[a]
	for (var b in reader) settings[b] = reader[b]
	root.dataset.mode = settings.theme === 'dark' ? 'dark' : 'light'
	root.dataset.skin = settings.theme === 'sepia' ? 'sepia' : 'default'
	root.dataset.layout = settings.layout
	root.dataset.size = String(settings.size)
	root.dataset.measure = settings.measure
	root.dataset.face = settings.face
})`

/**
 * The pre-paint script (added to theme.js by scripts/build-viewer.js): runs in the page head
 * before the stylesheet applies, reading the book's defaults (`data-book-reading` on `<html>`)
 * and the reader's stored choices.
 *
 * @returns {string} - Self-contained script
 */
export function prepaintScript() {
	const args = [
		JSON.stringify(READING_OPTIONS),
		JSON.stringify(READING_KEY),
		JSON.stringify(LEGACY_THEME_KEY)
	]
	return `${PREPAINT}(${args.join(', ')})`
}
