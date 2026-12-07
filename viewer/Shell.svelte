<script>
	/**
	 * Page shell shared by the static site build (server render) and the browser (hydration).
	 * `html` is the article rendered and sanitised by the booksmith render pipeline.
	 */
	let { title = '', html = '' } = $props()
</script>

<div class="min-h-screen bg-paper text-ink" data-booksmith-shell>
	<header class="px-4 py-3 border-b border-ink-soft">
		<p class="font-heading text-lg">{title}</p>
	</header>
	<main class="px-4 py-6 max-w-3xl mx-auto">
		<article class="prose">{@html html}</article>
	</main>
</div>
