<script lang="ts">
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import PlayTriangle from './play-triangle.svelte';

	interface Props extends HTMLButtonAttributes {
		label: string;
		/** Coral for the note that was asked, white for a guess, outlined for a list. */
		tone?: 'note' | 'guess' | 'list';
		size?: number;
		element?: HTMLButtonElement | null;
	}
	let {
		label,
		tone = 'note',
		size = 56,
		element = $bindable(null),
		class: className,
		...rest
	}: Props = $props();
</script>

<button
	{...rest}
	bind:this={element}
	type="button"
	class={['play squash', tone, className]}
	style:--size={`${size}px`}
	aria-label={label}
>
	<PlayTriangle width={tone === 'list' ? '36%' : '38%'} />
</button>

<style>
	.play {
		flex: none;
		width: var(--size);
		height: var(--size);
		padding: 0;
		border: 0;
		border-radius: 50%;
		display: grid;
		place-items: center;
		color: var(--black);
		cursor: pointer;
	}
	.note {
		background: var(--dot);
	}
	.guess {
		background: #ffffff;
	}
	.play:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.list {
		border: 1px solid var(--control);
		background: var(--face);
		color: var(--ink);
	}
</style>
