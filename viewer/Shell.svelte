<script>
	import Toc from './Toc.svelte'
	import Outline from './Outline.svelte'
	import Breadcrumb from './Breadcrumb.svelte'
	import Pager from './Pager.svelte'
	import Search from './Search.svelte'
	import { trackSections } from './sections.js'
	import { onMount } from 'svelte'
	import { commands } from '@rokkit/states'
	import { shortcuts } from '@rokkit/actions'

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

	let searchOpen = $state(false)
	let activeSection = $state(null)

	onMount(() => trackSections((id) => (activeSection = id)))

	onMount(() =>
		commands.registerMany([
			{
				id: 'search.open',
				label: 'Search the book',
				shortcut: 'mod+k',
				global: true,
				group: 'navigation',
				run: () => (searchOpen = true)
			},
			{
				id: 'search.open-slash',
				label: 'Search the book',
				shortcut: '/',
				group: 'navigation',
				run: () => (searchOpen = true)
			}
		])
	)
</script>

<div class="min-h-screen bg-paper text-ink" data-booksmith-shell use:shortcuts={commands}>
	<header class="flex items-center justify-between gap-4 px-4 py-3 border-b border-ink-soft">
		<a href={site.home} class="font-heading text-lg">{site.title}</a>
		<button
			type="button"
			onclick={() => (searchOpen = true)}
			class="text-sm text-ink-mute px-3 py-1 rounded border border-ink-soft">Search</button
		>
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
			<Outline {headings} active={activeSection} />
		</aside>
	</div>
</div>

<Search bind:open={searchOpen} />
