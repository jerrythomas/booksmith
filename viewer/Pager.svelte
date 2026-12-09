<script>
	/** Previous and next pages in reading order. */
	let { prev = null, next = null } = $props()
</script>

{#if prev || next}
	<nav aria-label="Pages" class="flex justify-between gap-4 mt-12 pt-6 border-t border-ink-soft">
		{#if prev}
			<a href={prev.href} rel="prev" class="flex flex-col">
				<span class="text-xs text-ink-mute">Previous</span>
				<span>{prev.title}</span>
			</a>
		{:else}
			<span></span>
		{/if}
		{#if next}
			<a href={next.href} rel="next" class="flex flex-col text-right">
				<span class="text-xs text-ink-mute">Next</span>
				<span>{next.title}</span>
			</a>
		{/if}
	</nav>
{/if}
