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
	import { spokenName } from '../music.ts';
	import PlayButton from './play-button.svelte';
	let { rows, verb = 'heard as' }: { rows: readonly MixUpRow[]; verb?: string } = $props();
</script>

<ul>
	{#each rows as row (row.id)}
		<li>
			<PlayButton
				tone="list"
				size={44}
				label={`Play ${spokenName(row.asked)}, then ${spokenName(row.answered)}`}
				onclick={row.play}
			/>
			<span class="name">{row.asked}</span>
			<span class="quiet">{verb}</span>
			<span class="name">{row.answered}</span>
			<span class="quiet times">{row.times}</span>
		</li>
	{/each}
</ul>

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
		display: grid;
		grid-column: 1 / -1;
		grid-template-columns: subgrid;
		align-items: center;
		padding: 8px 0;
		border-top: 1px solid var(--edge);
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
</style>
