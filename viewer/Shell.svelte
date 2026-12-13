<script>
	import Toc from './Toc.svelte'
	import Outline from './Outline.svelte'
	import Breadcrumb from './Breadcrumb.svelte'
	import Pager from './Pager.svelte'
	import Minimap from './Minimap.svelte'
	import { zoomableDiagrams, diagramFor } from './diagrams.js'
	import { trackSections } from './sections.js'
	import { onMount } from 'svelte'
	import { commands, vibe } from '@rokkit/states'
	import { shortcuts, themable } from '@rokkit/actions'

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
		next = null,
		scenes = [],
		live = false
	} = $props()

	let searchOpen = $state(false)
	// search (and its index library) stays out of the entry bundle: it is fetched and mounted,
	// closed, once the page is idle, so opening it is as immediate as before; opened earlier, it
	// mounts open
	let Search = $state(null)
	const loadSearch = () =>
		import('./Search.svelte').then((module) => (Search = module.default))
	onMount(() => {
		const idle = window.requestIdleCallback ?? ((run) => setTimeout(run, 200))
		idle(loadSearch)
	})
	function openSearch() {
		searchOpen = true
		if (!Search) loadSearch()
	}
	// reading settings: the panel is loaded the first time it is opened
	let readingOpen = $state(false)
	let readingLoaded = $state(false)
	let readingButton = $state()
	// contents drawer (paged layouts only): loaded the first time it is opened
	let contentsOpen = $state(false)
	let contentsButton = $state()
	let activeSection = $state(null)
	let mounted = $state(false)
	let diagram = $state(null)
	// the lightbox is loaded the first time a diagram is opened (openDiagram), keeping it out of
	// the entry bundle
	let lightbox = $state(false)
	let article = $state()
	let viewport = $state()
	// the reading layout (`data-layout` on <html>, set before paint and by the reading panel),
	// followed live; the one-page and two-page layouts page the article (pages.js, loaded when
	// first needed, with its controls in Pages.svelte). Emaki pages keep their own horizontal track.
	let layoutSetting = $state(null)
	const paged = $derived(
		mounted && !emaki && (layoutSetting === 'page' || layoutSetting === 'spread')
	)
	// a page whose content has no h1 (an imported chapter titled by an image, say) shows its title
	// as the heading, above the article so annotation offsets into the article's text stay put
	const untitled = $derived(!headings.some((heading) => heading.depth === 1))
	// an emaki story: the scenes run along one horizontal track that takes the page's full width
	const emaki = $derived(page.layout === 'emaki')
	// the scene in view: the first one until the story's navigation reports another (the server
	// cannot know the hash); writable, so emaki.js can set it
	let currentScene = $derived(scenes[0]?.id ?? null)

	onMount(() => trackSections((id) => (activeSection = id)))
	onMount(() => (mounted = true))
	onMount(() => zoomableDiagrams(article))
	onMount(() => {
		const root = document.documentElement
		const read = () => (layoutSetting = root.dataset.layout ?? 'scroll')
		read()
		const observer = new MutationObserver(read)
		observer.observe(root, { attributes: true, attributeFilter: ['data-layout'] })
		return () => observer.disconnect()
	})
	// story navigation: loaded only on emaki pages, so other pages never download it
	onMount(() => {
		if (!emaki) return undefined
		let stop = () => {}
		let stopped = false
		import('./emaki.js').then(({ startEmaki }) => {
			if (!stopped) stop = startEmaki(article, { onScene: (id) => (currentScene = id) })
		})
		return () => {
			stopped = true
			stop()
		}
	})

	// review and chat (live preview only): loaded on demand, so static sites never download them
	let reviewOpen = $state(false)
	let chatOpen = $state(false)
	let chatLoaded = $state(false)
	let chat = $state(null)
	let headerHeight = $state(0)
	let reviewer = $state()
	const review = $derived(live && mounted)

	onMount(() => {
		if (!live) return
		import('./chat/client.js')
			.then(({ chatStatus }) => chatStatus())
			.then((status) => (chat = status))
			.catch(() => (chat = { enabled: false, message: 'Chat is unavailable in this preview' }))
	})

	/** Opens one side panel, closing the other. */
	function toggle(panel) {
		if (panel === 'chat') {
			chatLoaded = true
			chatOpen = !chatOpen
			if (chatOpen) reviewOpen = false
		} else {
			reviewOpen = !reviewOpen
			if (reviewOpen) chatOpen = false
		}
	}

	/** A diagram element picked in the lightbox: close it and open the annotation form. */
	function annotateDiagram(element) {
		if (!reviewer?.annotateDiagram(element)) return false
		diagram = null
		return true
	}

	function openDiagram(event) {
		if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return
		const found = diagramFor(event.target)
		if (!found) return
		event.preventDefault()
		lightbox = true
		diagram = found
	}

	onMount(() =>
		commands.registerMany([
			{
				id: 'search.open',
				label: 'Search the book',
				shortcut: 'mod+k',
				global: true,
				group: 'navigation',
				run: openSearch
			},
			{
				id: 'search.open-slash',
				label: 'Search the book',
				shortcut: '/',
				group: 'navigation',
				run: openSearch
			}
		])
	)
</script>

<div
	class="min-h-screen bg-paper text-ink"
	data-booksmith-shell
	data-layout={emaki ? 'emaki' : undefined}
	data-paged={paged || undefined}
	style:--booksmith-header="{headerHeight}px"
	use:shortcuts={commands}
>
	<a href="#content" class="skip-link">Skip to content</a>
	<header
		class="relative flex items-center justify-between gap-4 px-4 py-3 border-b border-ink-soft"
		data-chrome
		bind:clientHeight={headerHeight}
	>
		<a href={site.home} class="font-heading text-lg min-w-0 truncate">{site.title}</a>
		<div class="flex items-center gap-2 shrink-0">
			{#if paged}
				<button
					type="button"
					bind:this={contentsButton}
					aria-haspopup="dialog"
					onclick={() => (contentsOpen = true)}
					class="text-sm text-ink-mute px-3 py-1 rounded border border-ink-soft">Contents</button
				>
			{/if}
			<button
				type="button"
				onclick={openSearch}
				class="text-sm text-ink-mute px-3 py-1 rounded border border-ink-soft">Search</button
			>
			{#if live}
				<button
					type="button"
					aria-expanded={reviewOpen}
					onclick={() => toggle('review')}
					class="text-sm text-ink-mute px-3 py-1 rounded border border-ink-soft">Review</button
				>
				<button
					type="button"
					aria-expanded={chatOpen}
					disabled={!chat?.enabled}
					title={chat && !chat.enabled ? chat.message : undefined}
					onclick={() => toggle('chat')}
					class="text-sm text-ink-mute px-3 py-1 rounded border border-ink-soft">Chat</button
				>
			{/if}
			<button
				type="button"
				bind:this={readingButton}
				aria-expanded={readingOpen}
				aria-haspopup="dialog"
				onclick={() => {
					readingLoaded = true
					readingOpen = !readingOpen
				}}
				class="text-sm text-ink-mute px-3 py-1 rounded border border-ink-soft">Reading</button
			>
		</div>
		{#if readingLoaded}
			{#await import('./Reading.svelte') then { default: Reading }}
				<Reading bind:open={readingOpen} opener={readingButton} />
			{/await}
		{/if}
	</header>
	<div class="layout grid gap-8 px-4 py-6">
		{#if !emaki}
			<aside class="layout-contents" data-chrome>
				<Toc items={nav} current={page.id} />
			</aside>
		{/if}
		<main id="content" tabindex="-1" class="layout-main min-w-0">
			<Breadcrumb crumbs={breadcrumb} />
			{#if untitled && page.title && !emaki}
				<div class="prose max-w-none mt-4"><h1>{page.title}</h1></div>
			{/if}
			<!-- diagrams in the article are made focusable after hydration (see diagrams.js); the
			     book's own stylesheets are confined to booksmith-book (src/formats/site/styles.js) -->
			<div class="pages-viewport" bind:this={viewport}>
				<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
				<article
					bind:this={article}
					class={['booksmith-book prose max-w-none mt-4', emaki && 'emaki-track']}
					onclick={openDiagram}
					onkeydown={openDiagram}
				>
					{@html html}
				</article>
			</div>
			{#if paged}
				{#await import('./Pages.svelte') then { default: Pages }}
					<Pages {viewport} {article} spread={layoutSetting === 'spread'} {prev} {next} />
				{/await}
			{/if}
			{#if emaki}
				<Minimap {scenes} current={currentScene} />
			{/if}
			{#if !paged}
				<Pager {prev} {next} />
			{/if}
		</main>
		{#if !emaki}
			<aside class="layout-outline" data-chrome>
				<Outline {headings} active={activeSection} />
			</aside>
		{/if}
	</div>
	{#if review}
		{#await import('./review/Review.svelte') then { default: Review }}
			<Review bind:this={reviewer} bind:open={reviewOpen} {article} content={page.id} {nav} />
		{/await}
	{/if}
	{#if live && chatLoaded && chat?.enabled}
		{#await import('./chat/Chat.svelte') then { default: Chat }}
			<Chat bind:open={chatOpen} status={chat} {page} {article} />
		{/await}
	{/if}
</div>

<svelte:body use:themable={{ theme: vibe }} />

{#if Search}
	<Search bind:open={searchOpen} />
{/if}
{#if contentsOpen}
	{#await import('./ContentsDrawer.svelte') then { default: ContentsDrawer }}
		<ContentsDrawer
			{Toc}
			{Outline}
			bind:open={contentsOpen}
			{nav}
			current={page.id}
			{headings}
			active={activeSection}
			opener={contentsButton}
		/>
	{/await}
{/if}
{#if lightbox}
	{#await import('./Lightbox.svelte') then { default: Lightbox }}
		<Lightbox bind:diagram onannotate={review ? annotateDiagram : null} />
	{/await}
{/if}
