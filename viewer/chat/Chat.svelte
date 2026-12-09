<script>
	import { tick } from 'svelte'
	import ChangesetReview from './ChangesetReview.svelte'
	import { acknowledgeNotice, streamChat } from './client.js'

	/**
	 * The chat panel of the live preview: ask Muse about the book or for changes. Each turn streams
	 * the model's words and the tools it used; edits arrive as a drafted changeset to review and
	 * save. Follow-up messages revise the same draft. Loaded on demand by the shell.
	 */
	let { open = $bindable(false), status, page, article } = $props()

	const NOTICE = "This book's content will be sent to Meta's Model API (Muse)."

	let acknowledgedHere = $state(false)
	let entries = $state([])
	let text = $state('')
	let scope = $state('page')
	let attachReview = $state(false)
	let draft = $state(null)
	let sending = $state(false)
	let reviewing = $state(false)
	let review = $state()
	let log = $state()

	const acknowledged = $derived(status.noticeAcknowledged || acknowledgedHere)
	const changeCount = $derived(draft ? draft.edits.filter((edit) => edit.accepted !== false).length : 0)

	async function add(entry) {
		entries.push(entry)
		await tick()
		log?.scrollTo({ top: log.scrollHeight })
	}

	async function acknowledge() {
		await acknowledgeNotice()
		acknowledgedHere = true
	}

	/** The selected text in the article, if any. */
	function selection() {
		const current = getSelection()
		const inside = current?.rangeCount && article?.contains(current.getRangeAt(0).commonAncestorContainer)
		return inside ? current.toString().trim() : ''
	}

	/** The request's scope as the API expects it. */
	function requestScope() {
		const review = attachReview || undefined
		if (scope === 'book') return { type: 'book', review }
		if (scope === 'selection') return { type: 'selection', path: page.file, quote: selection(), review }
		return { type: 'page', path: page.file, review }
	}

	const toolDetail = (input = {}) => input.path ?? input.query ?? ''

	const ON_EVENT = {
		text: (event) => add({ role: 'assistant', text: event.text }),
		tool: (event) =>
			add({ role: 'tool', text: `${event.name} ${toolDetail(event.input)}`.trim(), error: event.isError }),
		stopped: (event) => add({ role: 'note', text: event.reason }),
		error: (event) => add({ role: 'note', text: event.message, error: true }),
		changeset: (event) => (draft = event.changeset.edits.length ? event.changeset : draft)
	}

	async function send(event) {
		event.preventDefault()
		const message = text.trim()
		if (!message || sending) return
		if (scope === 'selection' && !selection()) {
			add({ role: 'note', text: 'Select text in the page first, or choose another scope.', error: true })
			return
		}
		sending = true
		text = ''
		add({ role: 'user', text: message })
		try {
			await streamChat({ text: message, scope: requestScope(), changeset: draft?.id }, (e) => ON_EVENT[e.type]?.(e))
		} catch (failure) {
			add({ role: 'note', text: failure.message, error: true })
		} finally {
			sending = false
		}
	}

	function saved(written) {
		draft = null
		add({ role: 'note', text: `Saved ${written.join(', ')}. The page reloads with the changes.` })
	}

	function discarded() {
		draft = null
		add({ role: 'note', text: 'Changes discarded.' })
	}

	/** Escape closes the panel (dialogs and forms handle their own Escape first). */
	function onkeydown(event) {
		if (open && !reviewing && event.key === 'Escape' && !event.defaultPrevented) open = false
	}
</script>

<svelte:window {onkeydown} />

<aside class="review-panel chat-panel bg-paper text-ink" aria-label="Chat" hidden={!open}>
	<div class="review-panel-header">
		<h2>Chat <span class="chat-model">{status.model}</span></h2>
		<button type="button" onclick={() => (open = false)}>Close</button>
	</div>

	{#if !acknowledged}
		<div class="chat-notice">
			<p>{NOTICE} Pages, diagrams and review comments the model reads leave this machine.</p>
			<button type="button" onclick={acknowledge}>Continue</button>
		</div>
	{:else}
		<div class="chat-log" bind:this={log} aria-live="polite">
			{#each entries as entry, i (i)}
				<p class="chat-entry" data-role={entry.role} data-error={entry.error || undefined}>
					{entry.text}
				</p>
			{/each}
			{#if draft}
				<button type="button" class="chat-review" onclick={() => {
					reviewing = true
					review.show(draft.id)
				}}
					>Review {changeCount} change{changeCount === 1 ? '' : 's'}</button
				>
			{/if}
		</div>

		<form class="chat-form" onsubmit={send}>
			<fieldset class="chat-scope">
				<legend>Scope</legend>
				<label><input type="radio" bind:group={scope} value="page" /> This page</label>
				<label><input type="radio" bind:group={scope} value="selection" /> Selection</label>
				<label><input type="radio" bind:group={scope} value="book" /> Whole book</label>
			</fieldset>
			<label class="chat-attach"><input type="checkbox" bind:checked={attachReview} /> Attach open review comments</label>
			<label for="chat-message">Message</label>
			<textarea id="chat-message" bind:value={text} rows="3" required disabled={sending}></textarea>
			<button type="submit" disabled={sending}>{sending ? 'Working…' : 'Send'}</button>
		</form>
	{/if}
</aside>

<ChangesetReview
	bind:this={review}
	onsaved={saved}
	ondiscarded={discarded}
	onclosed={() => (reviewing = false)}
/>
