import { render } from 'svelte/server'
import Shell from './Shell.svelte'

/**
 * Server-renders one page shell. Built into src/assets/viewer/server.js with Svelte bundled in,
 * so rendering needs no Svelte install.
 *
 * @param {Object} props - Shell props (`title`, `html`, …)
 * @returns {{ head: string, body: string }} - Markup for <head> and the shell element
 */
export function renderPage(props) {
	const { head, body } = render(Shell, { props })
	return { head, body }
}
