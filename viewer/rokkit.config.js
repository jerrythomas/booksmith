import { seaGlass, zenSumi } from '@rokkit/unocss/palettes'
import { THEME_KEY } from './theme-key.js'

/**
 * Warm paper for the sepia reading theme: the shade ladder of sea glass's `kiri` (paper at 50–200,
 * edge at 400, ink at 600–900) moved to a warm hue with more chroma, so pages read like an old
 * book. Ink stays dark enough for AA on the warmer, slightly darker paper (spec/viewer/themes).
 */
const washi = {
	50: '0.950 0.030 85',
	100: '0.935 0.034 84',
	200: '0.910 0.038 82',
	300: '0.870 0.040 80',
	400: '0.790 0.040 75',
	500: '0.680 0.040 65',
	600: '0.500 0.040 60',
	700: '0.440 0.042 58',
	800: '0.360 0.040 55',
	900: '0.250 0.035 50',
	950: '0.190 0.030 50'
}

/** Sepia: washi paper and brown ink, with zen-sumi's vermillion (a shade deeper) for links. */
const sepia = {
	...seaGlass.skin,
	surface: { light: 'washi', dark: 'yoru' },
	ink: { light: 'washi', dark: 'yoru' },
	primary: 'shu',
	accent: 'shu',
	overrides: {
		...seaGlass.skin.overrides,
		primary: { light: 'shu.700', dark: 'shu.500' },
		accent: { light: 'shu.700', dark: 'shu.500' },
		'paper-edge': { light: 'washi.400', dark: 'yoru.200' }
	}
}

/**
 * Rokkit configuration for the reader viewer. The default skin is sea glass (cool mist paper,
 * teal accents); `sepia` is the warm reading theme. Surface and ink roles are light/dark palette
 * pairs, so `data-mode="dark"` gets a real dark page. `storageKey` is where the earlier light/dark
 * choice was kept (see theme-key.js; reading settings now live in src/formats/site/reading.js).
 */
export default {
	palettes: { ...seaGlass.palettes, shu: zenSumi.palettes.shu, washi },
	colorSpace: 'oklch',
	skins: { default: seaGlass.skin, sepia },
	storageKey: THEME_KEY
}
