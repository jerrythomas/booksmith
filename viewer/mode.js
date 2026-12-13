import { vibe } from '@rokkit/states'
import { saveChoice, READING_KEY, validChoices } from '../src/formats/site/reading.js'

/** Rokkit skins the reader can be in: the default and the sepia reading theme. */
export const SKINS = ['default', 'sepia']

const systemDark = () => matchMedia('(prefers-color-scheme: dark)').matches

/** Whether the reader (or the book) has chosen a theme, so the system preference is not followed. */
function themeChosen() {
	const book = document.documentElement.dataset.bookReading
	try {
		if (validChoices(JSON.parse(book ?? 'null')).theme) return true
		return Boolean(validChoices(JSON.parse(localStorage.getItem(READING_KEY) ?? 'null')).theme)
	} catch {
		return false
	}
}

/**
 * Starts the browser theme from what the pre-paint script (theme.js) applied — mode and skin —
 * follows the system preference until a theme is chosen, and prints in the light theme. The
 * allowed skins are set before `themable` first runs, so the sepia skin is kept on hydration.
 *
 * @returns {() => void} - Stops following the system preference
 */
export function startTheme() {
	const root = document.documentElement.dataset
	vibe.allowedSkins = SKINS
	vibe.mode = root.mode === 'dark' ? 'dark' : 'light'
	vibe.skin = SKINS.includes(root.skin) ? root.skin : 'default'
	const query = matchMedia('(prefers-color-scheme: dark)')
	const follow = () => {
		if (!themeChosen()) vibe.mode = systemDark() ? 'dark' : 'light'
	}
	// paper is light: print in the light theme, then restore the reader's
	let screen = { mode: vibe.mode, skin: vibe.skin }
	const beforePrint = () => {
		screen = { mode: vibe.mode, skin: vibe.skin }
		vibe.mode = 'light'
		vibe.skin = 'default'
	}
	const afterPrint = () => {
		vibe.mode = screen.mode
		vibe.skin = screen.skin
	}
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
 * Switches to a reading theme and remembers the choice.
 *
 * @param {'light'|'sepia'|'dark'} theme - Theme
 */
export function chooseTheme(theme) {
	vibe.mode = theme === 'dark' ? 'dark' : 'light'
	vibe.skin = theme === 'sepia' ? 'sepia' : 'default'
	saveChoice(localStorage, { theme })
}

/**
 * Switches between light and dark and remembers the choice (the header's dark-mode toggle).
 *
 * @param {boolean} dark - Whether to use the dark theme
 */
export const chooseMode = (dark) => chooseTheme(dark ? 'dark' : 'light')
