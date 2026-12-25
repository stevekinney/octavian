<script lang="ts">
	import PlayTriangle from './play-triangle.svelte';
	import Vibraphone from './vibraphone.svelte';

	interface Props {
		/** Said by a screen reader. Seen only when it is a problem, since the button needs no caption. */
		prompt: string;
		problem?: boolean;
		/** True while a question is open, when R plays it again. */
		asking?: boolean;
		playLabel: string;
		disabled?: boolean;
		/** Goes up by one each time it sounds, which rings the button and shakes the bars. */
		rings: number;
		chord?: boolean;
		playButton?: HTMLButtonElement | null;
		onplay: () => void;
	}
	let {
		prompt,
		problem = false,
		asking = false,
		playLabel,
		disabled = false,
		rings,
		chord = false,
		playButton = $bindable(null),
		onplay
	}: Props = $props();
	const parity = $derived(rings === 0 ? '' : rings % 2 ? 'odd' : 'even');
	const CHORD_MALLETS = [
		{ bar: 4, y: 26, from: [250, 520] },
		{ bar: 11, y: -14, from: [960, 520] }
	] as const;
</script>

<div class={['picture', parity]}>
	<Vibraphone
		width={1200}
		height={420}
		bars={16}
		margin={40}
		mallets={chord ? CHORD_MALLETS : []}
		cover
	/>
</div>
<button
	bind:this={playButton}
	type="button"
	class={['play squash', parity]}
	aria-label={playLabel}
	{disabled}
	onclick={onplay}
>
	<PlayTriangle />
</button>
<span class={problem ? 'prompt' : 'cinder-sr-only'} role="status">{prompt}</span>
{#if asking && !problem}
	<span class="prompt key-only" aria-hidden="true"><kbd class="key">R</kbd> Play again</span>
{/if}

<style>
	.picture {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
	.play {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 112px;
		height: 112px;
		margin: -56px 0 0 -56px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: var(--dot);
		color: var(--black);
		box-shadow: 0 0 0 9px var(--black);
		display: grid;
		place-items: center;
		cursor: pointer;
	}
	.play:disabled {
		background: #b4b6b6;
		cursor: not-allowed;
	}
	.play:focus-visible {
		outline-offset: 9px;
	}
	/* The same condition as the key label itself. */
	@media not ((min-width: 600px) and (hover: hover) and (pointer: fine)) {
		.key-only {
			display: none;
		}
	}
	.prompt {
		position: absolute;
		left: 50%;
		bottom: 18px;
		transform: translateX(-50%);
		padding: 6px 12px;
		border-radius: 8px;
		background: var(--black);
		font-weight: 500;
		white-space: nowrap;
	}
	@media (prefers-reduced-motion: no-preference) {
		/* Two names for one motion: changing the name is what makes it start again. */
		.play.odd {
			animation: ring-odd 1.4s ease-out;
		}
		.play.even {
			animation: ring-even 1.4s ease-out;
		}
		.picture.odd {
			animation: shake-odd 0.5s ease-out;
		}
		.picture.even {
			animation: shake-even 0.5s ease-out;
		}
	}
	@keyframes ring-odd {
		from {
			box-shadow:
				0 0 0 9px #070808,
				0 0 0 11px #ffffff;
		}
		to {
			box-shadow:
				0 0 0 9px #070808,
				0 0 0 60px #ffffff00;
		}
	}
	@keyframes ring-even {
		from {
			box-shadow:
				0 0 0 9px #070808,
				0 0 0 11px #ffffff;
		}
		to {
			box-shadow:
				0 0 0 9px #070808,
				0 0 0 60px #ffffff00;
		}
	}
	@keyframes shake-odd {
		18% {
			translate: 0 4px;
		}
		42% {
			translate: 0 -3px;
		}
		70% {
			translate: 0 1.5px;
		}
	}
	@keyframes shake-even {
		18% {
			translate: 0 4px;
		}
		42% {
			translate: 0 -3px;
		}
		70% {
			translate: 0 1.5px;
		}
	}
	@media (max-width: 640px) and (orientation: portrait),
		(max-height: 560px) and (orientation: landscape) {
		.play {
			width: 80px;
			height: 80px;
			margin: -40px 0 0 -40px;
		}
		.play :global(svg) {
			width: 32px;
			height: 32px;
		}
	}
</style>
