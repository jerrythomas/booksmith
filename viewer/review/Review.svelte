<script>
	import { onMount } from 'svelte'
	import Annotator from './Annotator.svelte'
	import ReviewPanel from './ReviewPanel.svelte'
	import { listAnnotations } from './client.js'
	import { paint, reveal } from './paint.js'
	import { svgTargetFor } from '../../src/review/dom.js'

	/**
	 * The review tools of the live preview: loads the book's annotations, highlights this page's,
	 * and holds the annotation form and the side panel. Loaded on demand by the shell, so static
	 * sites never download it.
	 */
	let { article, content, nav = [], open = $bindable(false) } = $props()

	let annotations = $state([])
	let annotator = $state()

	const pages = $derived(
		Object.fromEntries(
			nav.flatMap(function flat(item) {
				return [[item.value, item.href], ...(item.children ?? []).flatMap(flat)]
			})
		)
	)

	async function refresh() {
		annotations = (await listAnnotations()).annotations
	}

	onMount(refresh)

	$effect(() => {
		if (article) paint(article, annotations, content)
	})

	/**
	 * Opens the annotation form for a diagram element picked in the lightbox.
	 *
	 * @param {Element} element - The article's element
	 * @returns {boolean} - False when the element is not something that can be annotated
	 */
	export function annotateDiagram(element) {
		const picked = svgTargetFor(article, element)
		if (!picked) return false
		annotator.openFor({ content, ...picked, quote: null, position: null })
		return true
	}
</script>

<Annotator bind:this={annotator} {article} {content} onsaved={refresh} />
<ReviewPanel
	bind:open
	{annotations}
	{content}
	{pages}
	onchanged={refresh}
	onshow={(annotation) => reveal(article, annotation)}
/>
