import 'virtual:uno.css'
import { hydrate } from 'svelte'
import Shell from './Shell.svelte'

const data = document.getElementById('booksmith-data')
const target = document.getElementById('booksmith')

if (data && target) {
	// the article is not repeated in the data; it is read back from the server-rendered page
	const article = target.querySelector('main article')
	const props = { ...JSON.parse(data.textContent), html: article ? article.innerHTML : '' }
	hydrate(Shell, { target, props })
}
