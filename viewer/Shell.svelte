<script>
	import Toc from './Toc.svelte'
	import Outline from './Outline.svelte'
	import Breadcrumb from './Breadcrumb.svelte'
	import Pager from './Pager.svelte'

	/**
	 * Page shell shared by the static site build (server render) and the browser (hydration).
	 * Presentational only: the site builder computes every prop. `html` is the article rendered
	 * and sanitised by the booksmith render pipeline, and is the only input inserted as HTML.
	 */
	let {
		site = { title: '', home: '/' },
		page = { id: null, title: '', route: '/' },
		html = '',
		nav = [],
		headings = [],
		breadcrumb = [],
		prev = null,
		next = null
	} = $props()
</script>

<div class="min-h-screen bg-paper text-ink" data-booksmith-shell>
	<header class="px-4 py-3 border-b border-ink-soft">
		<a href={site.home} class="font-heading text-lg">{site.title}</a>
	</header>
	<div class="grid gap-8 px-4 py-6 lg:grid-cols-[16rem_minmax(0,1fr)_12rem]">
		<aside>
			<Toc items={nav} current={page.id} />
		</aside>
		<main class="min-w-0">
			<Breadcrumb crumbs={breadcrumb} />
			<article class="prose max-w-none mt-4">{@html html}</article>
			<Pager {prev} {next} />
		</main>
		<aside>
			<Outline {headings} />
		</aside>
	</div>
</div>
