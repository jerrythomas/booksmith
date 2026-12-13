/**
 * The stylesheet EPUB pages of emaki stories link (`_booksmith/emaki.css`, packaged once when a
 * book has a story). A JavaScript module rather than a .css file because the package ships
 * `src/**\/*.js` only.
 *
 * Scenes are laid out calmly for a page-at-a-time reader. Motion is CSS only and plays when a
 * page opens: marked art and chart marks (`data-reveal`, staggered by `data-reveal-step`), the text
 * of fading scenes, and layers. Every animation only ever starts *from* a hidden state
 * (`backwards`), so a reader that does not animate CSS — or a reader who asks for reduced motion,
 * for whom none of it applies — sees every element at rest.
 */

export const EMAKI_STYLE_FILE = '_booksmith/emaki.css'

/** Delay before each reveal step, in seconds. */
const STEP_DELAY = (step) => (0.2 + step * 0.12).toFixed(2)

const steps = Array.from(
	{ length: 11 },
	(_, index) =>
		`  [data-reveal-step="${index + 1}"] { animation-delay: ${STEP_DELAY(index + 1)}s; }`
).join('\n')

export const EMAKI_STYLE = `/* Booksmith: emaki stories in an EPUB (see src/formats/epub/emaki-style.js). */

.emaki-scene { margin: 0 0 2em; }
.emaki-bg { margin: 0 0 1em; }
.emaki-bg svg, .emaki-bg img { display: block; width: 100%; height: auto; }
.emaki-layer { float: right; width: 40%; margin: 0 0 1em 1em; }
.emaki-layer img, .emaki-layer svg { display: block; width: 100%; height: auto; }
.emaki-choice ul { padding: 0; list-style: none; }
.emaki-choice li { display: inline-block; margin: 0 0.5em 0.5em 0; }
.emaki-choice a {
  display: inline-block;
  padding: 0.3em 0.9em;
  border: 1px solid currentColor;
  border-radius: 1em;
  text-decoration: none;
}
.chart svg { width: 100%; height: auto; }

@media (prefers-reduced-motion: no-preference) {
  @keyframes booksmith-fade { from { opacity: 0; } }
  @keyframes booksmith-rise { from { opacity: 0; transform: translateY(12%); } }
  @keyframes booksmith-zoom { from { opacity: 0; transform: scale(0.6); } }
  @keyframes booksmith-drift { from { opacity: 0; transform: translateX(-6%); } }

  [data-reveal] { animation: booksmith-fade 0.9s ease-out 0.2s backwards; }
  [data-reveal="rise"] { animation-name: booksmith-rise; transform-box: fill-box; }
  [data-reveal="zoom"] {
    animation-name: booksmith-zoom;
    transform-box: fill-box;
    transform-origin: center;
  }
${steps}

  .emaki-scene[data-transition="fade"] > :not(.emaki-bg) {
    animation: booksmith-fade 1.2s ease-out backwards;
  }
  .emaki-scene:not([data-transition="none"]) > .emaki-layer {
    animation: booksmith-drift 1.6s ease-out 0.3s backwards;
  }
}
`
