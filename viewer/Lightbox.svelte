<script>
	/**
	 * Diagram lightbox: shows one article diagram in a modal dialog where it can be zoomed (wheel,
	 * buttons, + and -) and panned (drag, arrow keys); 0 resets. `diagram` is
	 * `{ element, label }` for the article element that opened it; closing returns focus there.
	 * In the live preview `onannotate(element)` is given: an Annotate button then annotates an SVG
	 * image as a whole, or lets the reader pick an element of an inline SVG (the article's element
	 * is passed, not the lightbox copy's). It returns false when the element cannot be annotated.
	 */
	let { diagram = $bindable(null), onannotate = null } = $props()

	let picking = $state(false)
	let pickHint = $state(false)
	let pressed = null

	const MIN = 0.25
	const MAX = 8
	const STEP = 1.25
	const PAN = 40

	let dialog = $state()
	let stage = $state()
	let view = $state({ scale: 1, x: 0, y: 0 })
	let drag = null

	const isImage = $derived(diagram?.element instanceof HTMLImageElement)

	$effect(() => {
		if (!dialog) return
		if (diagram && !dialog.open) dialog.showModal()
		if (!diagram && dialog.open) dialog.close()
	})

	/** Zooms by `factor`, keeping the screen point (clientX, clientY) where it is. */
	function zoomAt(factor, clientX, clientY) {
		const scale = Math.min(MAX, Math.max(MIN, view.scale * factor))
		const rect = stage.getBoundingClientRect()
		const ratio = scale / view.scale
		view = {
			scale,
			x: view.x + (clientX - rect.left) * (1 - ratio),
			y: view.y + (clientY - rect.top) * (1 - ratio)
		}
	}

	/** Zooms about the centre of the diagram. */
	function zoom(factor) {
		const rect = stage.getBoundingClientRect()
		zoomAt(factor, rect.left + rect.width / 2, rect.top + rect.height / 2)
	}

	const reset = () => (view = { scale: 1, x: 0, y: 0 })
	const pan = (dx, dy) => (view = { ...view, x: view.x + dx, y: view.y + dy })

	const KEYS = {
		'+': () => zoom(STEP),
		'=': () => zoom(STEP),
		'-': () => zoom(1 / STEP),
		0: reset,
		ArrowLeft: () => pan(PAN, 0),
		ArrowRight: () => pan(-PAN, 0),
		ArrowUp: () => pan(0, PAN),
		ArrowDown: () => pan(0, -PAN)
	}

	function onkeydown(event) {
		const action = KEYS[event.key]
		if (!action || event.ctrlKey || event.metaKey || event.altKey) return
		event.preventDefault()
		action()
	}

	function onpointerdown(event) {
		if (event.button !== 0) return
		pressed = { x: event.clientX, y: event.clientY }
		drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
		event.currentTarget.setPointerCapture(event.pointerId)
	}

	function onpointermove(event) {
		if (drag?.id !== event.pointerId) return
		pan(event.clientX - drag.x, event.clientY - drag.y)
		drag = { ...drag, x: event.clientX, y: event.clientY }
	}

	/** The article element matching an element of the lightbox's copy (same position in the tree). */
	function originalOf(node) {
		const copy = stage.querySelector('svg')
		const path = []
		for (let current = node; current && current !== copy; current = current.parentElement) {
			path.unshift([...current.parentElement.children].indexOf(current))
		}
		return path.reduce((original, index) => original?.children[index], diagram.element)
	}

	/** In pick mode a click (not a drag) on the copy annotates that element. */
	function pick(event) {
		const moved = pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > 4
		const clicked = document.elementFromPoint(event.clientX, event.clientY)
		if (moved || !clicked || !stage.contains(clicked)) return
		const element = originalOf(clicked)
		pickHint = !(element && onannotate(element))
		if (!pickHint) picking = false
	}

	function onpointerup(event) {
		drag = null
		if (picking && event?.type === 'pointerup') pick(event)
		pressed = null
	}

	function startAnnotating() {
		if (isImage) {
			onannotate(diagram.element)
			return
		}
		picking = !picking
		pickHint = false
	}

	/** Wheel zoom needs a non-passive listener so the page does not scroll underneath. */
	function wheelZoom(node) {
		const onwheel = (event) => {
			event.preventDefault()
			zoomAt(Math.exp(-event.deltaY * 0.002), event.clientX, event.clientY)
		}
		node.addEventListener('wheel', onwheel, { passive: false })
		return () => node.removeEventListener('wheel', onwheel)
	}

	/** Shows a copy of an inline SVG diagram, sized by the lightbox rather than the article. */
	const svgCopy = (element) => (node) => {
		const copy = element.cloneNode(true)
		copy.removeAttribute('width')
		copy.removeAttribute('height')
		copy.removeAttribute('tabindex')
		node.replaceChildren(copy)
	}

	function onclose() {
		const opener = diagram?.element
		diagram = null
		drag = null
		picking = false
		pickHint = false
		reset()
		opener?.focus()
	}

	/** A click on the backdrop (the dialog itself, outside its content) closes it. */
	function onclick(event) {
		if (event.target === dialog) dialog.close()
	}
</script>

<dialog
	bind:this={dialog}
	aria-label={diagram?.label ?? 'Diagram'}
	class="lightbox bg-paper text-ink"
	{onclose}
	{onclick}
	{onkeydown}
>
	{#if diagram}
		<div class="lightbox-toolbar">
			<button type="button" onclick={() => zoom(1 / STEP)} aria-label="Zoom out">−</button>
			<button type="button" onclick={() => zoom(STEP)} aria-label="Zoom in">+</button>
			<button type="button" onclick={reset} aria-label="Reset zoom">1:1</button>
			{#if onannotate}
				<button type="button" aria-pressed={isImage ? undefined : picking} onclick={startAnnotating}
					>Annotate</button
				>
			{/if}
			<button type="button" onclick={() => dialog.close()}>Close</button>
		</div>
		{#if picking}
			<p class="lightbox-hint" role="status">
				{pickHint ? 'That part has no label or id to annotate; pick a label.' : 'Click a part of the diagram to annotate it.'}
			</p>
		{/if}
		<div
			class="lightbox-viewport"
			role="application"
			aria-label="Drag or use the arrow keys to pan; + and − to zoom; 0 to reset"
			{@attach wheelZoom}
			{onpointerdown}
			{onpointermove}
			{onpointerup}
			onpointercancel={onpointerup}
		>
			<div
				bind:this={stage}
				data-lightbox-stage
				style:transform="translate({view.x}px, {view.y}px) scale({view.scale})"
			>
				{#if isImage}
					<img src={diagram.element.getAttribute('src')} alt={diagram.label} draggable="false" />
				{:else}
					<div {@attach svgCopy(diagram.element)}></div>
				{/if}
			</div>
		</div>
	{/if}
</dialog>
