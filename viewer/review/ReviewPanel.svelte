<script>
	import { createAnnotation, updateAnnotation } from './client.js'

	/**
	 * The review side panel: the book's annotations as threads, filtered by page, status and kind,
	 * with replies, status changes and a way to jump to each one on the page. Orphans (whose text
	 * is gone) are listed with their original quote.
	 */
	let {
		open = $bindable(false),
		annotations = [],
		content,
		pages = {},
		onchanged = () => {},
		onshow = () => {}
	} = $props()

	let scope = $state('page')
	let status = $state('all')
	let kind = $state('all')
	let replies = $state({})
	let error = $state(null)

	const threads = $derived.by(() => {
		const roots = annotations.filter((a) => a.thread === a.id)
		return roots
			.filter((a) => scope === 'all' || a.target.content === content)
			.filter((a) => status === 'all' || a.status === status)
			.filter((a) => kind === 'all' || a.kind === kind)
			.map((root) => ({ root, replies: annotations.filter((a) => a.thread === root.id && a.id !== root.id) }))
	})

	async function act(run) {
		error = null
		try {
			await run()
			onchanged()
		} catch (failure) {
			error = failure.message
		}
	}

	const setStatus = (root, next) => act(() => updateAnnotation(root.id, { status: next }))

	const reply = (root) =>
		act(async () => {
			await createAnnotation({
				target: root.target,
				kind: 'comment',
				body: replies[root.id] ?? '',
				thread: root.id
			})
			replies[root.id] = ''
		})

	/** Escape closes the panel (the annotation form handles its own Escape first). */
	function onkeydown(event) {
		if (open && event.key === 'Escape' && !event.defaultPrevented) open = false
	}

	const where = (annotation) =>
		annotation.target.quote
			? annotation.target.quote.exact
			: `Diagram “${annotation.target.svg.label ?? ''}”: ${annotation.target.svg.text ?? annotation.target.svg.elementId ?? 'whole image'}`
</script>

<svelte:window {onkeydown} />

{#if open}
	<aside class="review-panel bg-paper text-ink" aria-label="Annotations">
		<div class="review-panel-header">
			<h2>Annotations</h2>
			<button type="button" onclick={() => (open = false)}>Close</button>
		</div>
		<div class="review-filters">
			<div class="annotation-field">
				<label for="review-scope">Pages</label>
				<select id="review-scope" bind:value={scope}>
					<option value="page">This page</option>
					<option value="all">All pages</option>
				</select>
			</div>
			<div class="annotation-field">
				<label for="review-status">Status</label>
				<select id="review-status" bind:value={status}>
					<option value="all">All</option>
					<option value="open">Open</option>
					<option value="resolved">Resolved</option>
					<option value="wontfix">Won't fix</option>
				</select>
			</div>
			<div class="annotation-field">
				<label for="review-kind">Kind</label>
				<select id="review-kind" bind:value={kind}>
					<option value="all">All</option>
					<option value="comment">Comment</option>
					<option value="suggestion">Suggestion</option>
					<option value="question">Question</option>
					<option value="note">Note</option>
				</select>
			</div>
		</div>
		{#if error}<p role="alert" class="annotation-error">{error}</p>{/if}
		{#if !threads.length}
			<p class="review-empty">No annotations here yet. Select text in the page to add one.</p>
		{/if}
		{#each threads as { root, replies: answers } (root.id)}
			<article class="review-thread" data-status={root.status}>
				<p class="review-meta">
					<span>{root.kind}</span> · <span>{root.author}</span> · <span>{root.status}</span>
					{#if root.orphaned}<strong class="review-orphaned">orphaned</strong>{/if}
				</p>
				<blockquote>{where(root)}</blockquote>
				<p class="review-body">{root.body}</p>
				{#if root.replacement}<p class="review-body">Replace with: “{root.replacement}”</p>{/if}
				{#each answers as answer (answer.id)}
					<p class="review-reply"><span>{answer.author}:</span> {answer.body}</p>
				{/each}
				<div class="review-actions">
					{#if root.target.content !== content}
						<a href={pages[root.target.content] ?? '#'}>Open page</a>
					{:else if !root.orphaned}
						<button type="button" onclick={() => onshow(root)}>Show in page</button>
					{/if}
					{#if root.status === 'open'}
						<button type="button" onclick={() => setStatus(root, 'resolved')}>Resolve</button>
						<button type="button" onclick={() => setStatus(root, 'wontfix')}>Won't fix</button>
					{:else}
						<button type="button" onclick={() => setStatus(root, 'open')}>Reopen</button>
					{/if}
				</div>
				<form
					class="review-reply-form"
					onsubmit={(event) => {
						event.preventDefault()
						reply(root)
					}}
				>
					<label for="reply-{root.id}">Reply</label>
					<textarea id="reply-{root.id}" bind:value={replies[root.id]} required rows="1"></textarea>
					<button type="submit">Send reply</button>
				</form>
			</article>
		{/each}
	</aside>
{/if}
