<script lang="ts">
	import type { Snippet } from 'svelte';
	interface Props {
		heading: string;
		right: number;
		total: number;
		note?: string;
		/** Said in place of the note where there is room for the picture it describes. */
		pictureNote?: string;
		children?: Snippet;
	}
	let { heading, right, total, note = '', pictureNote = '', children }: Props = $props();
</script>

<div class="score">
	<div class="heading">{heading}</div>
	<div class="number">
		{right}<span class="of">{` of ${total}`}<span class="what">{' right'}</span></span>
	</div>
	{#if note}<div class={['note', { 'narrow-only': pictureNote }]}>{note}</div>{/if}
	{#if pictureNote}<div class="note wide-only">{pictureNote}</div>{/if}
	{@render children?.()}
</div>

<style>
	.score {
		flex: 1 1 0;
		min-width: 0;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 6px;
	}
	.heading {
		font: 600 1.125rem/1.333 var(--sans);
	}
	.number {
		font: 500 min(148px, 24vw) / 1 var(--serif);
		letter-spacing: -0.02em;
		white-space: nowrap;
	}
	.of {
		color: #b4b6b6;
		font-size: 0.42em;
		letter-spacing: 0;
	}
	.note {
		color: #b4b6b6;
		font-size: 1rem;
		line-height: 1.375;
	}
	/* Smaller with a list to share the card with, and level with the list's own title. */
	@media (min-width: 641px) and (min-height: 561px) {
		:global(.card:has(> .review > .list)) .score {
			justify-content: flex-start;
		}
		:global(.card:has(> .review > .list)) .number {
			font-size: clamp(76px, 9vw, 112px);
		}
	}
	/* Upright on a phone, one line, so what was missed gets the screen. */
	@media (max-width: 640px) and (orientation: portrait) {
		.score {
			flex-flow: row wrap;
			align-items: baseline;
			justify-content: space-between;
			gap: 0 12px;
		}
		.number {
			font-size: 3.5rem;
		}
		.note {
			display: none;
		}
		.score > :global(.actions) {
			flex: 1 0 100%;
		}
	}
	/* Sideways on a phone, the number leaves room for the buttons under it. */
	@media (max-height: 560px) and (orientation: landscape) {
		.score {
			justify-content: flex-start;
			gap: 4px;
		}
		.heading {
			line-height: 1.375rem;
		}
		.number {
			font-size: min(80px, 20vh);
		}
	}
	/* No room for the word beside the title on the smallest phones. */
	@media (max-width: 350px) and (orientation: portrait) {
		.what {
			display: none;
		}
	}
</style>
