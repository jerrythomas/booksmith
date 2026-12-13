<script>
	import { startPages } from './pages.js'

	/**
	 * The page controls of the one-page and two-page layouts: starts paged reading on the article
	 * (pages.js) and shows Previous, the pages in view and Next. Loaded only when a paged layout is
	 * chosen, so scrolling readers never download it.
	 */
	let { viewport, article, spread = false, prev = null, next = null } = $props()

	let info = $state(null)
	let pager = null

	$effect(() => {
		pager = startPages(viewport, article, {
			spread,
			prev: prev?.href,
			next: next?.href,
			onChange: (pages) => (info = pages)
		})
		return () => {
			pager.stop()
			pager = null
		}
	})

	const label = $derived(
		!info
			? ''
			: info.first === info.last
				? `Page ${info.first} of ${info.count}`
				: `Pages ${info.first}–${info.last} of ${info.count}`
	)
</script>

{#if info}
	<nav class="page-controls" aria-label="Page turning" data-chrome>
		<button type="button" aria-label="Previous page" onclick={() => pager?.previous()}>‹</button>
		<span data-testid="page-indicator" aria-live="polite">{label}</span>
		<button type="button" aria-label="Next page" onclick={() => pager?.next()}>›</button>
	</nav>
{/if}
