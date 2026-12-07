/**
 * Pre-paint theme: loaded as a blocking classic script in <head> (inline scripts are refused by the
 * preview's Content-Security-Policy) so the page is drawn in the reader's theme from the start.
 * A theme the reader chose with the toggle wins; otherwise the system preference is used.
 * The storage key and value shape match viewer/mode.js, which writes the choice.
 */
;(() => {
	const stored = () => {
		try {
			return JSON.parse(localStorage.getItem('booksmith-theme') ?? 'null')?.mode
		} catch {
			return null // storage blocked or unreadable
		}
	}
	const system = () => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
	const mode = stored()
	const root = document.documentElement
	root.dataset.style = 'rokkit'
	root.dataset.mode = mode === 'light' || mode === 'dark' ? mode : system()
})()
