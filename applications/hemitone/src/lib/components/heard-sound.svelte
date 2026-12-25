<script lang="ts">
	import type { Snippet } from 'svelte';
	import MarkIcon from './mark-icon.svelte';
	import PlayButton from './play-button.svelte';

	interface Props {
		name: string;
		caption: string;
		tone: 'note' | 'guess';
		playLabel: string;
		onplay: () => void;
		/** Largest type size in pixels; long names pass a smaller one. */
		size?: number;
		/** Puts the neck's cross after the name, where there is no room to say "Not quite". */
		crossed?: boolean;
		/** The question as it was asked, kept beside its answer. */
		picture?: Snippet;
	}
	let {
		name,
		caption,
		tone,
		playLabel,
		onplay,
		size = 84,
		crossed = false,
		picture
	}: Props = $props();
</script>

<div class="heard" style:--name-size={`${size}px`}>
	<PlayButton {tone} label={playLabel} onclick={onplay} />
	<div class="words">
		<div class="name">
			{name}{#if crossed}<span class="cross"><MarkIcon kind="cross" size={9} /></span>{/if}
		</div>
		<div class={['caption', { low: /[gjpqy]/.test(name) }]}>{caption}</div>
	</div>
	{@render picture?.()}
</div>

<style>
	.heard {
		display: flex;
		align-items: center;
		gap: 16px;
		min-width: 0;
	}
	.words {
		min-width: 0;
	}
	.name {
		font: 500 var(--name-size) / 1.12 var(--serif);
		font-size: min(var(--name-size), 15vw);
		letter-spacing: -0.02em;
		white-space: nowrap;
	}
	.cross {
		display: inline-grid;
		place-items: center;
		width: 18px;
		height: 18px;
		margin-left: 6px;
		border-radius: 50%;
		box-shadow: inset 0 0 0 1.5px currentColor;
		vertical-align: 1px;
	}
	.caption {
		margin-top: -4px;
		color: #b4b6b6;
		font-size: 0.9375rem;
		line-height: 1.333;
	}
	/* Clear of the tail on a name such as "C major". */
	.low {
		margin-top: 4px;
	}
	@media (max-width: 860px), (max-height: 560px) and (orientation: landscape) {
		.heard {
			gap: 12px;
		}
	}
</style>
