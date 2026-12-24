<script lang="ts">
	import { onMount } from 'svelte';

	interface Props {
		/** The settings in one line. */
		summary: string;
		element?: HTMLButtonElement | null;
		onclick: () => void;
	}
	let { summary, element = $bindable(null), onclick }: Props = $props();

	// Until the page's script runs, a press would do nothing, so the button does not take one.
	let mounted = $state(false);
	onMount(() => {
		mounted = true;
	});
</script>

<button
	bind:this={element}
	type="button"
	class="settings"
	aria-haspopup="dialog"
	disabled={!mounted}
	{onclick}
>
	<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
		<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
			<path d="M2 5h6M13 5h3M2 13h3M10 13h6" />
			<circle cx="10.5" cy="5" r="2.3" />
			<circle cx="7.5" cy="13" r="2.3" />
		</g>
	</svg>
	<span>{summary}</span>
</button>

<style>
	.settings {
		max-width: 100%;
		min-height: 44px;
		padding: 6px 14px;
		border: 1px solid var(--control);
		border-radius: 10px;
		background: var(--face);
		color: var(--ink);
		font: 500 0.9375rem/1.333 var(--sans);
		display: flex;
		align-items: center;
		gap: 10px;
		text-align: left;
		cursor: pointer;
	}
	.settings:hover {
		background: var(--muted);
	}
	.settings svg {
		flex: none;
	}
</style>
