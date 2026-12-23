<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import Popover from '@lostgradient/cinder/popover';
	// On a phone the popover becomes a drawer, but Cinder does not load the drawer's styles with it
	// (COR-3517).
	import '@lostgradient/cinder/drawer/styles';

	interface Props {
		/** The current value, in words: "Frets 0 to 22". */
		value: string;
		/** What the filter is, for the panel: "Frets". */
		label: string;
		changed: boolean;
		children: Snippet;
	}
	let { value, label, changed, children }: Props = $props();
	let open = $state(false);
	let mounted = $state(false);
	onMount(() => {
		mounted = true;
	});
</script>

<Popover bind:open {label} placement="bottom-start" widthMode="none">
	{#snippet trigger()}
		<button type="button" class={{ changed }} disabled={!mounted} onclick={() => (open = !open)}>
			{value}
			<svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true">
				<path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" />
			</svg>
		</button>
	{/snippet}
	<div class="fields">{@render children()}</div>
</Popover>

<style>
	button {
		min-height: 44px;
		padding: 0 14px;
		border: 1px solid var(--control);
		border-radius: 10px;
		background: var(--face);
		color: var(--ink);
		font: 500 0.9375rem/1.333 var(--sans);
		display: flex;
		align-items: center;
		gap: 8px;
		white-space: nowrap;
		cursor: pointer;
	}
	.changed {
		border-color: var(--ink);
		font-weight: 600;
	}
	.fields {
		box-sizing: border-box;
		width: min(360px, 100vw - 48px);
		padding: 8px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
</style>
