import '@unocss/reset/tailwind.css'
import '@rokkit/themes/base/item'
import '@rokkit/themes/base/connector'
import '@rokkit/themes/base/tree'
import '@rokkit/themes/rokkit/tree'
import 'virtual:uno.css'
import './base.css'
import './emaki.css'
import './reading.css'
import { hydrate } from 'svelte'
import Shell from './Shell.svelte'
import { startTheme } from './mode.js'

const data = document.getElementById('booksmith-data')
const target = document.getElementById('booksmith')

if (data && target) {
	// the article is not repeated in the data; it is read back from the server-rendered page
	const article = target.querySelector('main article')
	const props = { ...JSON.parse(data.textContent), html: article ? article.innerHTML : '' }
	// before hydration, so the shell's first render already uses the theme the pre-paint script applied
	startTheme()
	hydrate(Shell, { target, props })

	// booksmith serve: reload when this page, or the navigation shared by every page, was rebuilt
	if (props.live) {
		const events = new EventSource('/_booksmith/events')
		events.onmessage = (event) => {
			const message = JSON.parse(event.data)
			if (message.type === 'nav' || message.routes?.includes(location.pathname)) location.reload()
		}
	}
}
