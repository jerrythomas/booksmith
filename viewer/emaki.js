/**
 * Navigation along an emaki story's track (see viewer/emaki.css): a vertical wheel scrolls
 * sideways, ← → / PageUp PageDown step one scene, links to a scene (choices, `[[id]]`, the
 * minimap) glide to it, and the scene in view is kept in the URL hash. Marked art is revealed
 * by CSS (emaki.css), or here where scroll-driven animations are unsupported.
 */

const STEP = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }
const TYPING =
	'input, textarea, select, [contenteditable=""], [contenteditable="true"], dialog[open]'
/** Pixels per wheel delta unit: pixels, lines, pages. */
const WHEEL_UNIT = [1, 16, 800]

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const hashId = () => decodeURIComponent(location.hash.slice(1))

/**
 * The scroll position that shows a scene: centred, or from its start when it is wider than the
 * track.
 *
 * @param {HTMLElement} track - Track
 * @param {HTMLElement} scene - Scene
 * @returns {number} - scrollLeft, within the track's scroll range
 */
function sceneLeft(track, scene) {
	const spare = track.clientWidth - scene.offsetWidth
	const left = spare < 0 ? scene.offsetLeft : scene.offsetLeft - spare / 2
	// where the track can actually stop, so a glide's end can be recognised
	return Math.min(Math.max(0, left), track.scrollWidth - track.clientWidth)
}

/** The scene under the middle of the track. */
function sceneInView({ track, scenes }) {
	const middle = track.scrollLeft + track.clientWidth / 2
	return scenes.find((scene) => scene.offsetLeft + scene.offsetWidth > middle) ?? scenes.at(-1)
}

const modified = (event) => event.altKey || event.ctrlKey || event.metaKey || event.shiftKey

/** Whether a key press or click belongs to something else: a field, a dialog, a shortcut. */
function ignored(event) {
	return event.defaultPrevented || modified(event) || Boolean(event.target.closest?.(TYPING))
}

/** Makes a scene current: in the hash, and reported once when it changes. */
function mark(story, id) {
	if (location.hash !== `#${id}`) history.replaceState(history.state, '', `#${id}`)
	if (id === story.current) return
	story.current = id
	story.onScene(id)
}

/** Moves the track to a scene, gliding unless asked not to or the reader prefers less motion. */
function show(story, scene, smooth = true) {
	const left = sceneLeft(story.track, scene)
	const moving = Math.abs(story.track.scrollLeft - left) > 1
	// while a glide is under way, the scenes it passes are not "current"
	story.gliding = smooth && moving && !reducedMotion()
	story.target = left
	story.track.scrollTo({ left, behavior: story.gliding ? 'smooth' : 'instant' })
	mark(story, scene.id)
}

const byId = (story, id) => story.scenes.find((scene) => scene.id === id)

/** A vertical wheel scrolls the track sideways (not when zooming, not when already sideways). */
function onWheel(story, event) {
	const sideways = Math.abs(event.deltaX) >= Math.abs(event.deltaY)
	if (event.ctrlKey || event.metaKey || sideways) return
	event.preventDefault()
	story.gliding = false
	story.track.scrollLeft += event.deltaY * WHEEL_UNIT[event.deltaMode]
}

/** ← → / PageUp PageDown step one scene from the current one. */
function onKey(story, event) {
	const step = STEP[event.key]
	if (!step || ignored(event)) return
	event.preventDefault()
	const index = story.scenes.findIndex((scene) => scene.id === story.current)
	show(story, story.scenes[Math.min(story.scenes.length - 1, Math.max(0, index + step))])
}

/** The scene a plain click on a same-page link goes to, if it is one of this story's. */
function linkedScene(story, event) {
	const link = event.target.closest?.('a[href^="#"]')
	if (!link || event.button !== 0 || ignored(event)) return undefined
	return byId(story, decodeURIComponent(link.getAttribute('href').slice(1)))
}

/** Event handlers for a story, keyed by the target and event they listen to. */
function handlers(story) {
	const settle = () => mark(story, sceneInView(story).id)
	return {
		track: {
			scroll: () => story.gliding || settle(),
			scrollend: () => {
				// a glide that a new step interrupted can end after the new one has started; only
				// the end of the glide under way (or of the reader's own scrolling) settles
				if (story.gliding && Math.abs(story.track.scrollLeft - story.target) > 2) return
				story.gliding = false
				settle()
			},
			// the reader taking over (dragging, touching) ends a glide
			pointerdown: () => (story.gliding = false),
			wheel: (event) => onWheel(story, event)
		},
		window: {
			keydown: (event) => onKey(story, event),
			hashchange: () => {
				const scene = byId(story, hashId())
				if (scene) show(story, scene)
			}
		},
		document: {
			click: (event) => {
				const scene = linkedScene(story, event)
				if (!scene) return
				event.preventDefault()
				show(story, scene)
			}
		}
	}
}

/**
 * Shows the scene the URL names, or the first one. The browser's own jump to a linked scene also
 * scrolled the page; the track is enough.
 *
 * @param {Object} story - Story state
 * @param {HTMLElement} [linked] - Scene named by the hash
 */
function openAt(story, linked) {
	show(story, linked ?? story.scenes[0], false)
	if (linked) window.scrollTo({ top: 0, behavior: 'instant' })
}

/**
 * Reveals marked art (`data-reveal`) as it comes into view, where the browser cannot drive the
 * reveal from the scroll position itself (see emaki.css). Not started for reduced motion, so
 * nothing is ever hidden then.
 *
 * @param {HTMLElement} track - Track
 * @returns {() => void} - Stops observing
 */
function revealFallback(track) {
	if (CSS.supports('animation-timeline', 'view()') || reducedMotion()) return () => {}
	if (typeof IntersectionObserver !== 'function') return () => {}
	const observer = new IntersectionObserver(
		(entries) =>
			entries
				.filter((entry) => entry.isIntersecting)
				.forEach((entry) => {
					entry.target.classList.add('is-revealed')
					observer.unobserve(entry.target)
				}),
		{ root: track, threshold: 0.2 }
	)
	track.querySelectorAll('[data-reveal]').forEach((element) => observer.observe(element))
	track.classList.add('emaki-observe')
	return () => {
		observer.disconnect()
		track.classList.remove('emaki-observe')
	}
}

/**
 * Starts navigation on a track.
 *
 * @param {HTMLElement} track - The article holding the scenes
 * @param {{ onScene?: (id: string) => void }} [options] - Hears when the current scene changes
 * @returns {() => void} - Stops it
 */
export function startEmaki(track, { onScene = () => {} } = {}) {
	const scenes = [...track.querySelectorAll(':scope > .emaki-scene')]
	if (scenes.length === 0) return () => {}
	const story = { track, scenes, onScene, current: null, gliding: false, target: 0 }
	const targets = { track, window, document }
	const listeners = Object.entries(handlers(story)).flatMap(([target, events]) =>
		Object.entries(events).map(([type, listener]) => [targets[target], type, listener])
	)
	// only scrolling is passive: the wheel, key and click handlers cancel what they take over
	listeners.forEach(([target, type, listener]) =>
		target.addEventListener(type, listener, { passive: type === 'scroll' })
	)

	openAt(story, byId(story, hashId()))
	const stopReveals = revealFallback(track)

	return () => {
		stopReveals()
		listeners.forEach(([target, type, listener]) => target.removeEventListener(type, listener))
	}
}
