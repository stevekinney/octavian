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
		/** The computer key that gives this answer. */
		shortcut?: string;
		onclick: () => void;
	}
	let {
		label,
		spoken = spokenName(label),
		mark = null,
		disabled = false,
		large = false,
		shortcut,
		onclick
	}: Props = $props();
</script>

<button
	type="button"
	class={['squash', mark, { large }]}
	aria-label={spoken + (mark === 'right' ? ', the answer' : mark === 'wrong' ? ', your guess' : '')}
	aria-keyshortcuts={shortcut}
	aria-disabled={disabled ? 'true' : undefined}
	onclick={() => {
		if (!disabled) onclick();
	}}
>
	{#if mark === 'right'}<span class="dot pop"></span>{/if}
	{#if mark === 'wrong'}<MarkIcon kind="cross" />{/if}
	<span>{label}</span>
	{#if shortcut}<kbd class="key" aria-hidden="true">{shortcut}</kbd>{/if}
</button>

<style>
	button {
		position: relative;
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
	button > span:not(.dot) {
		min-inline-size: 0;
		overflow-wrap: anywhere;
	}
	kbd {
		position: absolute;
		left: 12px;
		top: 50%;
		translate: 0 -50%;
	}
	.large {
		min-height: 64px;
		font-size: 1.0625rem;
	}
	/* Room for the key beside the name, where the key shows. */
	@media (min-width: 600px) and (hover: hover) and (pointer: fine) {
		.large {
			padding-inline: 44px 12px;
		}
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
