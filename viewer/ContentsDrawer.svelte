<script>
	/**
	 * The contents and the page outline in a modal drawer, for the paged layouts where the side
	 * columns give their width to the pages. A native <dialog>: focus stays inside, Escape closes
	 * it and focus returns to the button that opened it. Choosing a link closes it.
	 * The Shell passes its own Toc and Outline components in: importing them here would make the
	 * bundler split them, with the code they share, out of the entry into a chunk every page loads.
	 */
	let {
		Toc,
		Outline,
		open = $bindable(false),
		nav = [],
		current = null,
		headings = [],
		active = null,
		opener = null
	} =
		$props()

	/** Shows the dialog modally while it is mounted (an attachment). */
	function modal(dialog) {
		dialog.showModal()
		return () => dialog.open && dialog.close()
	}

	function onclose() {
		open = false
		opener?.focus()
	}

	function onclick(event) {
		if (event.target.closest('a')) open = false
	}
</script>

<dialog {@attach modal} class="contents-drawer bg-paper text-ink" aria-label="Contents" {onclose} {onclick}>
	<div class="contents-drawer-head">
		<span class="font-medium">Contents</span>
		<button type="button" class="text-sm text-ink-mute px-3 py-1 rounded border border-ink-soft" onclick={onclose}
			>Close</button
		>
	</div>
	<Toc items={nav} {current} />
	<Outline {headings} {active} />
</dialog>
