/**
 * Where the reader's explicit theme choice is kept: viewer/mode.js writes it and the pre-paint
 * script (generated from Rokkit's themeInitScript by scripts/build-viewer.js) reads it. A module
 * of its own so the browser bundle does not pull in the palettes from rokkit.config.js.
 */
export const THEME_KEY = 'booksmith-theme'
