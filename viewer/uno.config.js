import { defineConfig } from 'unocss'
import { presetRokkit } from '@rokkit/unocss'
import { seaGlass } from '@rokkit/unocss/palettes'

/**
 * Sea-glass: cool mist paper with teal accents. Its surface and ink roles are light/dark palette
 * pairs, so `data-mode="dark"` gets a real dark page rather than the light values again.
 */
export default defineConfig({
	presets: [presetRokkit({ palettes: seaGlass.palettes, colorSpace: 'oklch', skin: seaGlass.skin })]
})
