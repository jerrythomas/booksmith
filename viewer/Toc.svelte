<script>
	import { Tree } from '@rokkit/ui'

	/**
	 * Table of contents. Items carry `href`, so Rokkit's Tree renders real links (with
	 * aria-current on the current page) that work before and without hydration.
	 */
	let { items = [], current = null } = $props()
</script>

<nav aria-label="Contents" class="text-sm">
	<Tree {items} value={current} />
</nav>
