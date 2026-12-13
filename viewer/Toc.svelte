<script>
	import { Tree } from '@rokkit/ui'
	import { onMount } from 'svelte'

	/**
	 * Table of contents. Items carry `href`, so Rokkit's Tree renders real links (with
	 * aria-current on the current page) that work before and without hydration. In a long book the
	 * current page is scrolled into view within the list (never by scrolling the window).
	 */
	let { items = [], current = null } = $props()
	let nav = $state()

	onMount(() => {
		const link = nav?.querySelector('[aria-current="page"]')
		if (!link || nav.scrollHeight <= nav.clientHeight) return
		const top = link.getBoundingClientRect().top - nav.getBoundingClientRect().top + nav.scrollTop
		nav.scrollTop = top - nav.clientHeight / 2
	})
</script>

<nav aria-label="Contents" class="toc text-sm" bind:this={nav}>
	<Tree {items} value={current} />
</nav>
