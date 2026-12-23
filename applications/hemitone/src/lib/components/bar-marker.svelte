<script lang="ts">
	import { barPosition } from './bar-picture.svelte';
	import MarkIcon from './mark-icon.svelte';

	interface Props {
		pitchClass: number;
		/** Percent from the top of the picture. */
		y: number;
		kind?: 'note' | 'guess';
		size?: number;
		delay?: number;
	}
	let { pitchClass, y, kind = 'note', size = 28, delay = 0 }: Props = $props();
</script>

<span
	class={['marker drop', kind]}
	style:left={barPosition(pitchClass)}
	style:top={`${y}%`}
	style:--size={`${size}px`}
	style:--delay={`${delay}s`}
	aria-hidden="true"
>
	{#if kind === 'guess'}<MarkIcon kind="cross" size={13} />{/if}
</span>

<style>
	.marker {
		position: absolute;
		width: var(--size);
		height: var(--size);
		margin: calc(var(--size) / -2) 0 0 calc(var(--size) / -2);
		border-radius: 50%;
		display: grid;
		place-items: center;
		box-shadow: 0 0 0 5px var(--black);
	}
	.note {
		background: var(--dot);
	}
	.guess {
		background: var(--black);
		box-shadow:
			0 0 0 5px var(--black),
			inset 0 0 0 2px #ffffff;
	}
</style>
