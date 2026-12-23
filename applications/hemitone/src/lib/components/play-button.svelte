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
		onclick,
		...rest
	}: Props = $props();
	/** Counts presses. Each one rings the button, so it answers even with the sound off. */
	let presses = $state(0);
</script>

<button
	{...rest}
	bind:this={element}
	type="button"
	class={['play squash', tone, className]}
	style:--size={`${size}px`}
	aria-label={label}
	onclick={(event) => {
		presses += 1;
		onclick?.(event);
	}}
>
	{#key presses}
		{#if presses > 0}<span class="ring"></span>{/if}
	{/key}
	<PlayTriangle width={tone === 'list' ? '36%' : '38%'} />
</button>

<style>
	.play {
		position: relative;
		--ring: var(--ink);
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
	.ring {
		position: absolute;
		inset: -3px;
		border: 3px solid var(--ring);
		border-radius: 50%;
		opacity: 0;
		pointer-events: none;
		animation: fade 0.7s 2 ease-out;
	}
	@media (prefers-reduced-motion: no-preference) {
		.ring {
			animation-name: ring;
		}
	}
	@keyframes fade {
		from {
			opacity: 1;
		}
	}
	@keyframes ring {
		from {
			opacity: 1;
			scale: 1;
		}
		to {
			opacity: 0;
			scale: 1.45;
		}
	}
	.note {
		--ring: var(--dot);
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
