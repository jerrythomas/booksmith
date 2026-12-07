import { vibe } from '@rokkit/states'

/** Where the reader's explicit theme choice is kept; viewer/theme.js reads the same key. */
export const THEME_KEY = 'booksmith-theme'

const systemDark = () => matchMedia('(prefers-color-scheme: dark)').matches

/** @returns {string | null} - The stored choice, if any */
function storedMode() {
	try {
		return JSON.parse(localStorage.getItem(THEME_KEY) ?? 'null')?.mode ?? null
	} catch {
		return null
	}
}

/**
 * Starts the browser theme from what viewer/theme.js already applied, follows the system
 * preference until the reader makes a choice, and prints in the light theme. Only an explicit
 * choice is stored, so a reader who never touches the toggle keeps following their system.
 *
 * @returns {() => void} - Stops following the system preference
 */
export function startTheme() {
	vibe.mode = document.documentElement.dataset.mode === 'dark' ? 'dark' : 'light'
	const query = matchMedia('(prefers-color-scheme: dark)')
	const follow = () => {
		if (!storedMode()) vibe.mode = systemDark() ? 'dark' : 'light'
	}
	// paper is light: print in the light theme, then restore the reader's
	let screenMode = vibe.mode
	const beforePrint = () => {
		screenMode = vibe.mode
		vibe.mode = 'light'
	}
	const afterPrint = () => (vibe.mode = screenMode)
	query.addEventListener('change', follow)
	addEventListener('beforeprint', beforePrint)
	addEventListener('afterprint', afterPrint)
	return () => {
		query.removeEventListener('change', follow)
		removeEventListener('beforeprint', beforePrint)
		removeEventListener('afterprint', afterPrint)
	}
}

/**
 * Switches between light and dark and remembers the choice.
 *
 * @param {boolean} dark - Whether to use the dark theme
 */
export function chooseMode(dark) {
	vibe.mode = dark ? 'dark' : 'light'
	try {
		localStorage.setItem(THEME_KEY, JSON.stringify({ mode: vibe.mode }))
	} catch {
		// storage blocked: the choice lasts for this page only
	}
}
