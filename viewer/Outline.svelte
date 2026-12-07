<script>
	/** Sections of the current page (levels 2 and 3), linked by heading id; `active` is marked. */
	let { headings = [], active = null } = $props()

	const sections = $derived(headings.filter((heading) => heading.depth === 2 || heading.depth === 3))
</script>

{#if sections.length > 0}
	<nav aria-label="On this page" class="text-sm">
		<p class="font-medium text-ink-mute mb-2">On this page</p>
		<ul class="space-y-1">
			{#each sections as heading (heading.id)}
				<li class={heading.depth === 3 ? 'pl-3' : ''}>
					<a
						href={`#${heading.id}`}
						aria-current={heading.id === active ? 'location' : undefined}
						class="text-ink-mute hover:text-ink aria-[current=location]:text-primary aria-[current=location]:font-medium"
						>{heading.text}</a
					>
				</li>
			{/each}
		</ul>
	</nav>
{/if}
