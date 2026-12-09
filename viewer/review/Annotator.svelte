<script>
	import { onMount, tick } from 'svelte'
	import { selectionOffsets } from '../../src/review/dom.js'
	import { domSections } from '../../src/review/sections.js'
	import { createSelector } from '../../src/review/selector.js'
	import { createAnnotation } from './client.js'

	/**
	 * Annotating in the live preview: selecting text in the article offers an "Annotate" button,
	 * which opens the annotation form. `openFor(target)` opens the form directly for a diagram
	 * target (picked in the lightbox). `onsaved` runs after the preview stored the annotation.
	 */
	let { article, content, onsaved = () => {} } = $props()

	const KINDS = [
		{ value: 'comment', label: 'Comment' },
		{ value: 'suggestion', label: 'Suggestion' },
		{ value: 'question', label: 'Question' },
		{ value: 'note', label: 'Note' }
	]

	let selected = $state(null)
	let target = $state(null)
	let kind = $state('comment')
	let body = $state('')
	let replacement = $state('')
	let error = $state(null)
	let saving = $state(false)
	let note = $state()

	/** The selection as a text target on this page, with where to show the button. */
	function currentSelection() {
		const selection = getSelection()
		if (!article || !selection?.rangeCount || selection.isCollapsed) return null
		const range = selection.getRangeAt(0)
		const offsets = selectionOffsets(article, range)
		if (!offsets) return null
		const section = domSections(article).find((s) => s.heading === offsets.heading)
		const rect = range.getBoundingClientRect()
		return {
			target: { content, ...createSelector(section, offsets.start, offsets.end), svg: null },
			// just below the selection, kept on screen
			top: Math.min(Math.max(8, rect.bottom + 6), innerHeight - 48),
			left: Math.min(Math.max(8, rect.left), innerWidth - 120)
		}
	}

	onMount(() => {
		const update = () => {
			if (!target) selected = currentSelection()
		}
		document.addEventListener('selectionchange', update)
		return () => document.removeEventListener('selectionchange', update)
	})

	/**
	 * Opens the annotation form for a target.
	 *
	 * @param {Object} next - Annotation target
	 */
	export async function openFor(next) {
		target = next
		selected = null
		kind = 'comment'
		body = ''
		replacement = ''
		error = null
		await tick()
		note?.focus()
	}

	function close() {
		target = null
		error = null
	}

	async function save(event) {
		event.preventDefault()
		saving = true
		try {
			await createAnnotation({
				target,
				kind,
				body,
				...(kind === 'suggestion' ? { replacement } : {})
			})
			getSelection()?.removeAllRanges()
			close()
			onsaved()
		} catch (failure) {
			error = failure.message
		} finally {
			saving = false
		}
	}

	function onkeydown(event) {
		if (target && event.key === 'Escape') {
			event.preventDefault()
			close()
		}
	}
</script>

<svelte:window {onkeydown} />

{#if selected && !target}
	<button
		type="button"
		class="annotate-button"
		style:top="{selected.top}px"
		style:left="{selected.left}px"
		onmousedown={(event) => event.preventDefault()}
		onclick={() => openFor(selected.target)}>Annotate</button
	>
{/if}

{#if target}
	<form class="annotation-form bg-paper text-ink" aria-label="New annotation" onsubmit={save}>
		{#if target.quote}
			<blockquote class="annotation-quote">{target.quote.exact}</blockquote>
		{:else}
			<p class="annotation-quote">Diagram “{target.svg.label ?? ''}”: {target.svg.text ?? target.svg.elementId ?? 'whole image'}</p>
		{/if}
		<div class="annotation-field">
			<label for="annotation-kind">Kind</label>
			<select id="annotation-kind" bind:value={kind}>
				{#each KINDS as option (option.value)}
					<option value={option.value}>{option.label}</option>
				{/each}
			</select>
		</div>
		<div class="annotation-field">
			<label for="annotation-note">Note</label>
			<textarea id="annotation-note" bind:this={note} bind:value={body} required rows="3"></textarea>
		</div>
		{#if kind === 'suggestion'}
			<div class="annotation-field">
				<label for="annotation-replacement">Replace with</label>
				<input id="annotation-replacement" type="text" bind:value={replacement} />
			</div>
		{/if}
		{#if error}<p role="alert" class="annotation-error">{error}</p>{/if}
		<div class="annotation-actions">
			<button type="button" onclick={close}>Cancel</button>
			<button type="submit" disabled={saving}>Save</button>
		</div>
	</form>
{/if}
