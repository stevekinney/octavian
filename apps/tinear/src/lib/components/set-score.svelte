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
	<div class="number">{right}<span class="of">{` of ${total}`}</span></div>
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
</style>
