import 'virtual:uno.css'
import { hydrate } from 'svelte'
import Shell from './Shell.svelte'

const data = document.getElementById('booksmith-data')
const target = document.getElementById('booksmith')

if (data && target) {
	hydrate(Shell, { target, props: JSON.parse(data.textContent) })
}
