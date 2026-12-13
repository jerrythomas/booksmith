<script>
	import '@rokkit/themes/base/toggle'
	import '@rokkit/themes/rokkit/toggle'
	import { Toggle } from '@rokkit/ui'
	import { onMount } from 'svelte'
	import { saveChoice } from '../src/formats/site/reading.js'
	import { chooseTheme } from './mode.js'

	/**
	 * Reading settings panel: theme, layout, text size, line width and face, each a Rokkit Toggle
	 * (a radio group with arrow-key navigation). A choice applies at once — the same `<html>`
	 * attributes the pre-paint script sets — and is remembered (src/formats/site/reading.js).
	 * Escape or a click outside closes it; focus then returns to the button that opened it.
	 */
	let { open = $bindable(false), opener = null } = $props()

	const GROUPS = [
		{
			name: 'theme',
			label: 'Theme',
			options: [
				{ label: 'Light', value: 'light' },
				{ label: 'Sepia', value: 'sepia' },
				{ label: 'Dark', value: 'dark' }
			]
		},
		{
			name: 'layout',
			label: 'Layout',
			options: [
				{ label: 'Scroll', value: 'scroll' },
				{ label: 'One page', value: 'page' },
				{ label: 'Two pages', value: 'spread' }
			]
		},
		{
			name: 'size',
			label: 'Text size',
			options: ['Smallest', 'Smaller', 'Normal', 'Larger', 'Largest'].map((label, index) => ({
				label,
				value: index + 1
			}))
		},
		{
			name: 'measure',
			label: 'Line width',
			options: [
				{ label: 'Narrow', value: 'narrow' },
				{ label: 'Medium', value: 'medium' },
				{ label: 'Wide', value: 'wide' }
			]
		},
		{
			name: 'face',
			label: 'Face',
			options: [
				{ label: 'Sans', value: 'sans' },
				{ label: 'Serif', value: 'serif' }
			]
		}
	]

	/** The settings in effect, read from the attributes the pre-paint script set. */
	function current() {
		const root = document.documentElement.dataset
		return {
			theme: root.mode === 'dark' ? 'dark' : root.skin === 'sepia' ? 'sepia' : 'light',
			layout: root.layout,
			size: Number(root.size),
			measure: root.measure,
			face: root.face
		}
	}

	let settings = $state(current())
	let panel = $state()

	function choose(name, value) {
		settings[name] = value
		if (name === 'theme') return chooseTheme(value)
		document.documentElement.dataset[name] = String(value)
		saveChoice(localStorage, { [name]: value })
	}

	function close() {
		open = false
		opener?.focus()
	}

	function onkeydown(event) {
		if (event.key === 'Escape' && open) {
			event.preventDefault()
			close()
		}
	}

	function onpointerdown(event) {
		if (open && !panel?.contains(event.target) && !opener?.contains(event.target)) open = false
	}

	$effect(() => {
		if (open) panel?.querySelector('[role="radio"][aria-checked="true"]')?.focus()
	})

	onMount(() => {
		settings = current()
	})
</script>

<svelte:window onkeydowncapture={onkeydown} {onpointerdown} />

{#if open}
	<div
		bind:this={panel}
		role="dialog"
		aria-label="Reading settings"
		class="reading-panel border border-ink-soft bg-paper text-ink"
		data-chrome
	>
		{#each GROUPS as group (group.name)}
			<div class="reading-setting">
				<span class="reading-setting-label" aria-hidden="true">{group.label}</span>
				<Toggle
					options={group.options}
					label={group.label}
					size="sm"
					value={settings[group.name]}
					onchange={(value) => choose(group.name, value)}
				/>
			</div>
		{/each}
	</div>
{/if}
