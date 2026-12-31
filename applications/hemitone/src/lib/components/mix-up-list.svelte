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
	let { rows }: { rows: readonly MixUpRow[] } = $props();
	/** Too long for half a phone's width, such as "Diminished". */
	const long = $derived(
		rows.some((row) => `${row.asked} ${row.answered}`.split(' ').some((word) => word.length > 6))
	);

	/** Nothing to compare when every pair was missed once. */
	const counted = $derived(rows.some((row) => row.times !== 'once'));

	/** Rows below the last one in view, for a list that scrolls. */
	let below = $state(0);
	let scrolls = $state(false);
	const EDGE = 1;
	const HEADS_HEIGHT = 20;
	let element: HTMLElement;
	const showMore = () => {
		if (below) element.scrollBy({ top: element.clientHeight - HEADS_HEIGHT });
		else element.scrollTo({ top: 0 });
	};
	/** Ends a list that scrolls on a whole row, so no name is cut through. */
	const wholeRows: Attachment<HTMLElement> = (list) => {
		const count = () => {
			const end = list.getBoundingClientRect().bottom + EDGE;
			below = [...list.children].filter((row) => row.getBoundingClientRect().bottom > end).length;
		};
		const fit = () => {
			list.style.maxHeight = '';
			const taken = list.nextElementSibling?.matches('.more')
				? 0
				: Number.parseFloat(getComputedStyle(list).getPropertyValue('--more-height'));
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
		// The card settles after the list first measures itself, which squeezes it or gives it room.
		const settling = new ResizeObserver(fit);
		for (const part of [list, ...(list.closest('.card')?.children ?? [])]) settling.observe(part);
		list.addEventListener('scroll', count, { passive: true });
		return () => {
			stopped = true;
			window.removeEventListener('resize', fit);
			settling.disconnect();
			list.removeEventListener('scroll', count);
		};
	};
</script>

<ul class={{ long }} bind:this={element} {@attach wholeRows}>
	<li class="heads" aria-hidden="true">
		<span>The answer</span>
		<span class="guess">Your guess</span>
		{#if counted}<span class="times">Missed</span>{/if}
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
			<span class="note">
				<span class="said" aria-hidden="true">You said</span>
				<span class="name">{row.answered}</span>
				<span class="quiet caption">guess</span>
			</span>
			{#if counted}<span class="quiet times">{row.times}</span>{/if}
		</li>
	{/each}
</ul>
<!-- At the end of the list the button goes back to the start, so the list keeps its size. The keyboard
     and a screen reader reach every row without it. -->
{#if scrolls}
	<button
		type="button"
		class={['more', { ended: !below }]}
		tabindex="-1"
		aria-hidden="true"
		onclick={showMore}
	>
		{below ? `${below} more below` : 'Back to the top'}
		<svg width="12" height="12" viewBox="0 0 12 12">
			<path
				d="M2 4l4 4 4-4"
				fill="none"
				stroke="currentColor"
				stroke-width="1.7"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
	</button>
{/if}

<style>
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) minmax(0, 1fr) auto;
		column-gap: 14px;
	}
	li {
		margin: 0;
		display: grid;
		grid-column: 1 / -1;
		grid-template-columns: subgrid;
		align-items: center;
		min-height: var(--row-height, auto);
		padding: 8px 0;
		border-top: 1px solid var(--edge);
	}
	.said {
		display: none;
	}
	.note {
		position: relative;
		display: grid;
	}
	/* Said once above the columns, and to a screen reader with every name. */
	.heads {
		position: sticky;
		top: 0;
		z-index: 1;
		min-height: auto;
		padding: 0 0 5px;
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
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	ul,
	.more {
		--more-height: 44px;
	}
	/* The last row of the list, as wide as the others, with its words under the names. */
	.more {
		flex: none;
		height: var(--more-height);
		margin: 0;
		padding: 0 0 0 58px;
		border: 0;
		border-top: 1px solid var(--edge);
		background: transparent;
		color: var(--ink);
		font: 500 0.9375rem/1.25 var(--sans);
		text-decoration: underline;
		text-underline-offset: 3px;
		text-decoration-thickness: 1px;
		display: flex;
		align-items: center;
		gap: 6px;
		cursor: pointer;
	}
	.ended svg {
		rotate: 180deg;
	}
	.name {
		font: 500 1.875rem/1.2 var(--serif);
	}
	.quiet {
		color: var(--subtle);
	}
	.times {
		text-align: right;
	}
	@media (max-width: 640px) and (orientation: portrait),
		(max-height: 560px) and (orientation: landscape) {
		ul {
			column-gap: 12px;
		}
		li {
			padding: 5px 0;
		}
		.heads {
			padding: 0 0 2px;
		}
		.more {
			padding-left: 56px;
		}
		.name {
			font-size: 1.5rem;
			line-height: 1.15;
		}
		li:not(.heads) .times {
			font-size: 0.875rem;
		}
	}
	/* Half a small window holds two long chord names with room between them. */
	@media (min-width: 861px) and (max-width: 1023px) and (min-height: 561px) {
		.name {
			font-size: 1.5rem;
		}
	}
	@media (max-height: 560px) and (orientation: landscape) {
		ul,
		.more {
			--more-height: 36px;
		}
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
	/* Long names go one above the other, with the guess smaller and named on every row. */
	@media (max-width: 640px) and (orientation: portrait) {
		.long {
			grid-template-columns: auto minmax(0, 1fr) auto;
		}
		.long li > :global(:first-child) {
			grid-row: 1 / span 2;
		}
		.long .times {
			grid-row: 1;
			grid-column: 3;
		}
		/* The count stays with the first line of a name that takes two. */
		.long .times,
		.long .note:not(:has(.said)) {
			align-self: baseline;
		}
		.long .heads .guess {
			display: none;
		}
		.long .note {
			grid-column: 2;
		}
		.long .said {
			display: inline;
			color: var(--subtle);
			font-size: 0.875rem;
		}
		/* Under the count too, so the longest name keeps to one line. */
		.long .note:has(.said) {
			grid-column: 2 / -1;
			display: block;
			line-height: 1.3;
		}
		.long .note + .note .name {
			color: var(--subtle);
			font-size: 1.125rem;
			line-height: 1.3;
		}
	}
	/* Long names stay on one line where there are two columns for them. */
	@media (min-width: 641px) and (min-height: 561px) {
		.long .name {
			font-size: 1.25rem;
			line-height: 1.15;
		}
	}
</style>
