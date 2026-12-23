<script lang="ts">
	import { spokenName } from '../music.ts';
	import MarkIcon from './mark-icon.svelte';

	interface Props {
		label: string;
		/** What a screen reader says, when it is more than the label. */
		spoken?: string;
		mark?: 'right' | 'wrong' | null;
		disabled?: boolean;
		large?: boolean;
		onclick: () => void;
	}
	let {
		label,
		spoken = spokenName(label),
		mark = null,
		disabled = false,
		large = false,
		onclick
	}: Props = $props();
</script>

<button
	type="button"
	class={['squash', mark, { large }]}
	aria-label={spoken + (mark === 'right' ? ', the answer' : mark === 'wrong' ? ', your guess' : '')}
	aria-disabled={disabled ? 'true' : undefined}
	onclick={() => {
		if (!disabled) onclick();
	}}
>
	{#if mark === 'right'}<span class="dot pop"></span>{/if}
	{#if mark === 'wrong'}<MarkIcon kind="cross" />{/if}
	<span>{label}</span>
</button>

<style>
	button {
		min-height: 48px;
		padding: 4px 8px;
		border: 1px solid var(--control);
		border-radius: 10px;
		background: var(--face);
		color: var(--ink);
		font: 600 0.9375rem/1.333 var(--sans);
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		cursor: pointer;
	}
	button:hover:not([aria-disabled]) {
		border-color: var(--ink);
	}
	button[aria-disabled] {
		cursor: default;
	}
	.large {
		min-height: 64px;
		font-size: 1.125rem;
	}
	.right {
		border-color: var(--ink);
		background: var(--ink);
		color: var(--paper);
	}
	.wrong {
		background: var(--muted);
	}
	.dot {
		flex: none;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--dot);
	}
</style>
