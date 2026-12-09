import { seaGlass } from '@rokkit/unocss/palettes'
import { THEME_KEY } from './theme-key.js'

/**
 * Rokkit configuration for the reader viewer. Sea-glass: cool mist paper with teal accents; its
 * surface and ink roles are light/dark palette pairs, so `data-mode="dark"` gets a real dark page.
 * `storageKey` is where the reader's explicit theme choice is kept (see theme-key.js).
 */
export default {
	palettes: seaGlass.palettes,
	colorSpace: 'oklch',
	skin: seaGlass.skin,
	storageKey: THEME_KEY
}
