<script>
	/** Path from the book's home to the current page; the last crumb is not a link. */
	let { crumbs = [] } = $props()
</script>

{#if crumbs.length > 1}
	<nav aria-label="Breadcrumb" class="text-sm text-ink-mute">
		<ol class="flex flex-wrap gap-1">
			{#each crumbs as crumb, index (index)}
				<li>
					{#if crumb.href}
						<a href={crumb.href} class="hover:text-ink">{crumb.title}</a>
						<span aria-hidden="true">/</span>
					{:else}
						<span aria-current="page">{crumb.title}</span>
					{/if}
				</li>
			{/each}
		</ol>
	</nav>
{/if}
