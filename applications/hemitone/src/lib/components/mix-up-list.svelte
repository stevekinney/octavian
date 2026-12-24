<script lang="ts" module>
	export type MixUpRow = {
		id: string;
		asked: string;
		answered: string;
		times: string;
		play: () => void;
	};
</script>

<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import { spokenName } from '../music.ts';
	import PlayButton from './play-button.svelte';
	let { rows, verb = 'heard as' }: { rows: readonly MixUpRow[]; verb?: string } = $props();
	/** Too long for half a phone's width, such as "Diminished". */
	const long = $derived(
		rows.some((row) => `${row.asked} ${row.answered}`.split(' ').some((word) => word.length > 6))
	);

	/** Rows below the last one in view, for a list that scrolls. */
	let below = $state(0);
	let scrolls = $state(false);
	const MORE_HEIGHT = 20;
	const EDGE = 1;
	/** Ends a list that scrolls on a whole row, so no name is cut through. */
	const wholeRows: Attachment<HTMLElement> = (list) => {
		const count = () => {
			const end = list.getBoundingClientRect().bottom + EDGE;
			below = [...list.children].filter((row) => row.getBoundingClientRect().bottom > end).length;
		};
		const fit = () => {
			list.style.maxHeight = '';
			const taken = list.nextElementSibling?.matches('.more') ? 0 : MORE_HEIGHT;
			scrolls = list.scrollHeight > list.clientHeight + EDGE;
			if (scrolls) {
				list.scrollTop = 0;
				const top = list.getBoundingClientRect().top;
				const ends = [...list.children].map((row) => row.getBoundingClientRect().bottom - top);
				const last = ends.filter((end) => end <= list.clientHeight - taken + EDGE).at(-1);
				if (last) list.style.maxHeight = `${last}px`;
			}
			count();
		};
		fit();
		let stopped = false;
		void document.fonts.ready.then(() => {
			if (!stopped) fit();
		});
		window.addEventListener('resize', fit);
		list.addEventListener('scroll', count, { passive: true });
		return () => {
			stopped = true;
			window.removeEventListener('resize', fit);
			list.removeEventListener('scroll', count);
		};
	};
</script>

<ul class={{ long }} {@attach wholeRows}>
	<li class="heads" aria-hidden="true">
		<span>The answer</span><span>Your guess</span><span class="times">Missed</span>
	</li>
	{#each rows as row (row.id)}
		<li>
			<PlayButton
				tone="list"
				size={44}
				label={`Play ${spokenName(row.asked)}, then ${spokenName(row.answered)}`}
				onclick={row.play}
			/>
			<span class="note">
				<span class="name">{row.asked}</span>
				<span class="quiet caption">answer</span>
			</span>
			<span class="quiet verb">{verb}</span>
			<span class="note">
				<span class="said">{verb}</span>
				<span class="name">{row.answered}</span>
				<span class="quiet caption">guess</span>
			</span>
			<span class="quiet times">{row.times}</span>
		</li>
	{/each}
</ul>
<!-- The words go at the end of the list, and their place stays so the list keeps its size. -->
{#if scrolls}
	<p class="more" aria-hidden="true">{below ? `${below} more below` : ''}</p>
{/if}

<style>
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: auto auto auto auto minmax(max-content, 1fr);
		column-gap: 14px;
	}
	li {
		margin: 0;
		display: grid;
		grid-column: 1 / -1;
		grid-template-columns: subgrid;
		align-items: center;
		padding: 8px 0;
		border-top: 1px solid var(--edge);
	}
	.caption,
	.said,
	.heads {
		display: none;
	}
	.more {
		flex: none;
		height: 20px;
		margin: 0;
		color: var(--subtle);
		font-size: 0.8125rem;
		line-height: 20px;
		text-align: center;
	}
	.name {
		min-width: 44px;
		font: 500 1.875rem/1.2 var(--serif);
	}
	.quiet {
		color: var(--subtle);
	}
	.times {
		text-align: right;
	}
	/* On a phone the two names keep their own columns, captioned as they are in the drills. */
	@media (max-width: 640px) and (orientation: portrait),
		(max-height: 560px) and (orientation: landscape) {
		ul {
			grid-template-columns: auto minmax(0, 1fr) minmax(0, 1fr) auto;
			column-gap: 12px;
		}
		li {
			padding: 5px 0;
		}
		.note {
			position: relative;
			display: grid;
		}
		.verb {
			display: none;
		}
		/* Said once above the columns, and to a screen reader with every name. */
		.heads {
			position: sticky;
			top: 0;
			z-index: 1;
			display: grid;
			padding: 0 0 2px;
			border: 0;
			background: var(--face);
			color: var(--subtle);
			font-size: 0.8125rem;
			line-height: 1.25;
			white-space: nowrap;
		}
		.heads > :first-child {
			grid-column: 2;
		}
		.heads .times {
			font-size: inherit;
		}
		.caption {
			position: absolute;
			display: block;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			font-size: 0.8125rem;
			line-height: 1.2;
		}
		.name {
			min-width: 0;
			font-size: 1.5rem;
			line-height: 1.15;
		}
		.times {
			font-size: 0.875rem;
		}
	}
	@media (max-height: 560px) and (orientation: landscape) {
		li {
			padding: 1px 0;
		}
		/* Smaller to look at, and as large to press, so the circles stay clear of the lines. */
		li > :global(.play) {
			--size: 36px !important;
			margin: 4px;
		}
		li > :global(.play)::after {
			content: '';
			position: absolute;
			inset: -4px;
		}
	}
	@media (max-width: 350px) and (orientation: portrait) {
		.name {
			font-size: 1.25rem;
		}
	}
	/* Long names go one above the other, and the second reads "heard as Minor". */
	@media (max-width: 640px) and (orientation: portrait) {
		.long {
			grid-template-columns: auto minmax(0, 1fr) auto;
		}
		.long li > :global(:first-child),
		.long .times {
			grid-row: 1 / span 2;
		}
		.long .times {
			grid-column: 3;
		}
		.long .heads {
			display: none;
		}
		.long .note {
			grid-column: 2;
		}
		.long .said {
			display: inline;
		}
		.long .note:has(.said) {
			display: flex;
			flex-wrap: wrap;
			align-items: baseline;
			gap: 0 0.3em;
			color: var(--subtle);
			font: 400 0.9375rem/1.35 var(--sans);
		}
		.long .said + .name {
			font: 500 1.125rem/1.2 var(--serif);
		}
	}
</style>
