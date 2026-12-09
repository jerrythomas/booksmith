<script>
	import { changeset as loadChangeset, changesetPreview, decideEdit, saveChanges, discardChanges } from './client.js'

	/**
	 * Review of a drafted changeset: each edit as source (removed and added lines) and the
	 * affected pages as they would render, with Accept or Reject per edit, then Save or Discard.
	 * `show(id)` opens it; `onsaved`, `ondiscarded` and `onclosed` report the outcome.
	 */
	let { onsaved = () => {}, ondiscarded = () => {}, onclosed = () => {} } = $props()

	let dialog = $state()
	let draft = $state(null)
	let pages = $state({})
	let view = $state('source')
	let error = $state(null)
	let busy = $state(false)

	const kept = $derived(draft ? draft.edits.filter((edit) => edit.accepted !== false) : [])
	const lines = (marker, text) => text.replace(/\n$/, '').split('\n').map((line) => `${marker} ${line}`)

	async function load(changesetId) {
		error = null
		view = 'source'
		draft = await loadChangeset(changesetId)
		pages = await changesetPreview(changesetId)
	}

	/**
	 * Opens the review of a changeset.
	 *
	 * @param {string} changesetId - Changeset id
	 */
	export function show(changesetId) {
		draft = null
		dialog.showModal()
		load(changesetId).catch((failure) => (error = failure.message))
	}

	const close = () => dialog.close()

	async function act(run) {
		busy = true
		error = null
		try {
			await run()
		} catch (failure) {
			error = failure.message
		} finally {
			busy = false
		}
	}

	const setDecision = (edit, accepted) =>
		act(async () => {
			draft = await decideEdit(draft.id, edit.id, edit.accepted === accepted ? null : accepted)
			pages = await changesetPreview(draft.id)
		})

	const save = () =>
		act(async () => {
			const { written } = await saveChanges(draft.id)
			close()
			onsaved(written)
		})

	const discard = () =>
		act(async () => {
			await discardChanges(draft.id)
			close()
			ondiscarded()
		})

	const decisionLabel = (edit) =>
		edit.accepted === true ? 'accepted' : edit.accepted === false ? 'rejected' : 'undecided'
</script>

{#snippet decisions(edit)}
	<div class="changeset-actions">
		<button type="button" aria-pressed={edit.accepted === true} disabled={busy} onclick={() => setDecision(edit, true)}
			>Accept</button
		>
		<button type="button" aria-pressed={edit.accepted === false} disabled={busy} onclick={() => setDecision(edit, false)}
			>Reject</button
		>
	</div>
{/snippet}

<dialog
	bind:this={dialog}
	aria-label="Review changes"
	class="changeset-review bg-paper text-ink"
	onclose={onclosed}
>
	{#if draft}
		<header class="changeset-header">
			<h2>{draft.summary || 'Drafted changes'}</h2>
			{#if draft.resolves.length}
				<p>Resolves {draft.resolves.length} review comment{draft.resolves.length === 1 ? '' : 's'}</p>
			{/if}
		</header>
		<div role="tablist" aria-label="View" class="changeset-tabs">
			<button role="tab" type="button" aria-selected={view === 'source'} onclick={() => (view = 'source')}
				>Source</button
			>
			<button role="tab" type="button" aria-selected={view === 'rendered'} onclick={() => (view = 'rendered')}
				>Rendered</button
			>
		</div>
		<div role="tabpanel" class="changeset-body">
			{#if view === 'source'}
				{#each draft.edits as edit (edit.id)}
					<section class="changeset-edit" data-decision={decisionLabel(edit)}>
						<p class="changeset-edit-head">
							<span>{edit.op === 'write' ? 'New or rewritten file' : 'Edit'} · {edit.path}</span>
							<span>{decisionLabel(edit)}</span>
						</p>
						<pre class="changeset-diff">{#if edit.op === 'replace'}{#each lines('-', edit.old) as line, i (i)}<span
										class="removed">{line}</span
									>{/each}{#each lines('+', edit.new) as line, i (i)}<span class="added">{line}</span
									>{/each}{:else}{#each lines('+', edit.content) as line, i (i)}<span class="added"
										>{line}</span
									>{/each}{/if}</pre>
						{@render decisions(edit)}
					</section>
				{/each}
			{:else}
				{#each draft.edits as edit (edit.id)}
					<section class="changeset-edit compact" data-decision={decisionLabel(edit)}>
						<p class="changeset-edit-head">
							<span>{edit.op === 'write' ? 'New or rewritten file' : 'Edit'} · {edit.path}</span>
							<span>{decisionLabel(edit)}</span>
						</p>
						{@render decisions(edit)}
					</section>
				{/each}
				{#each Object.entries(pages) as [file, preview] (file)}
					<section class="changeset-page">
						<h3>{preview.title} <span>({file})</span></h3>
						<!-- rendered by the booksmith pipeline, which sanitises it like every page -->
						<div class="prose max-w-none" data-rendered-page>{@html preview.html}</div>
					</section>
				{:else}
					<p>No page changes with the current decisions.</p>
				{/each}
			{/if}
		</div>
		{#if error}<p role="alert" class="annotation-error">{error}</p>{/if}
		<footer class="changeset-footer">
			<button type="button" disabled={busy} onclick={discard}>Discard</button>
			<button type="button" onclick={close}>Close</button>
			<button type="button" class="changeset-save" disabled={busy || !kept.length} onclick={save}>Save</button>
		</footer>
	{:else if error}
		<p role="alert" class="annotation-error">{error}</p>
		<button type="button" onclick={close}>Close</button>
	{:else}
		<p>Loading the changes…</p>
	{/if}
</dialog>
