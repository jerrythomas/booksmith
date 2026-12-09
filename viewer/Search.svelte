<script>
	import { loadSearchIndex, search } from '../src/search/query.js'

	/**
	 * Full-text search over the book, in a native modal dialog. The index loads on first open; the
	 * query box is an ARIA combobox over a listbox of hits (arrows move, Enter opens, Escape closes).
	 */
	let { open = $bindable(false) } = $props()

	let dialog = $state()
	let input = $state()
	let query = $state('')
	let index = $state(null)
	let active = $state(0)

	const results = $derived(index && query.trim() ? search(index, query) : [])

	async function loadIndex() {
		if (index) return
		const response = await fetch('/_booksmith/search-index.json')
		index = loadSearchIndex(await response.text())
	}

	$effect(() => {
		if (open && !dialog.open) {
			dialog.showModal()
			input.focus()
			loadIndex()
		} else if (!open && dialog.open) {
			dialog.close()
		}
	})

	function go(hit) {
		open = false
		location.assign(hit.route)
	}

	function onkeydown(event) {
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault()
			const step = event.key === 'ArrowDown' ? 1 : -1
			active = Math.max(0, Math.min(results.length - 1, active + step))
		} else if (event.key === 'Enter' && results[active]) {
			event.preventDefault()
			go(results[active])
		}
	}
</script>

<dialog
	bind:this={dialog}
	aria-labelledby="booksmith-search-title"
	onclose={() => (open = false)}
	class="w-full max-w-xl rounded-lg border border-ink-soft bg-paper text-ink p-0 mt-[10vh] backdrop:bg-black/40"
>
	<h2 id="booksmith-search-title" class="sr-only">Search the book</h2>
	<input
		bind:this={input}
		bind:value={query}
		oninput={() => (active = 0)}
		{onkeydown}
		type="search"
		role="combobox"
		aria-label="Search the book"
		aria-autocomplete="list"
		aria-expanded={results.length > 0}
		aria-controls="booksmith-search-results"
		aria-activedescendant={results[active] ? `booksmith-search-result-${active}` : undefined}
		placeholder="Search…"
		class="w-full px-4 py-3 bg-transparent border-b border-ink-soft outline-none"
	/>
	<ul id="booksmith-search-results" role="listbox" class="max-h-[60vh] overflow-y-auto">
		{#each results as hit, position (hit.id)}
			<li
				id={`booksmith-search-result-${position}`}
				role="option"
				aria-selected={position === active}
				class="px-4 py-2 aria-selected:bg-primary-soft"
			>
				<a href={hit.route} tabindex="-1" onclick={() => (open = false)} class="block">
					<span class="block font-medium">{hit.page} › {hit.section}</span>
					<span class="block text-sm text-ink-mute">{hit.snippet}</span>
				</a>
			</li>
		{/each}
	</ul>
	{#if index && query.trim() && results.length === 0}
		<p class="px-4 py-3 text-ink-mute">No matches</p>
	{/if}
</dialog>
