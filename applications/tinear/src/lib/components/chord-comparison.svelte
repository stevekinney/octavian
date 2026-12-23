<script lang="ts">
	import type { ComparedColumn, ComparedNote } from '../chord-comparison.ts';
	import { spokenName } from '../music.ts';

	interface Props {
		columns: readonly ComparedColumn[];
		sentence: string;
		onplay: (midi: number) => void;
	}
	let { columns, sentence, onplay }: Props = $props();
	const rows = [
		{ side: 'chord', label: 'The chord' },
		{ side: 'guess', label: 'Your guess' }
	] as const;
</script>

{#snippet cell(note: ComparedNote | null, side: 'chord' | 'guess', differs: boolean)}
	{#if note}
		<button
			type="button"
			class={['squash', differs && side]}
			aria-label={`Play ${spokenName(note.name)}`}
			onclick={() => onplay(note.midi)}
		>
			{note.name}
		</button>
	{:else}<span></span>{/if}
{/snippet}

<div class="comparison">
	<p>{sentence}</p>
	<div class={['grid', { many: columns.length > 4 }]} style:--columns={columns.length}>
		{#each rows as { side, label } (side)}
			<span class="label">{label}</span>
			{#each columns as column, index (index)}
				{@render cell(column[side], side, column.differs)}
			{/each}
		{/each}
		{#if columns.some((column) => column.caption)}
			<span></span>
			{#each columns as column, index (index)}
				<span class="caption">{column.caption}</span>
			{/each}
		{/if}
	</div>
</div>

<style>
	.comparison {
		flex: 1 1 380px;
		min-width: 0;
	}
	p {
		margin: 0 0 18px;
		font-size: 1.0625rem;
		line-height: 1.47;
	}
	.grid {
		display: grid;
		grid-template-columns: 78px repeat(var(--columns), minmax(0, 1fr));
		align-items: center;
		gap: 10px;
	}
	.label {
		color: #b4b6b6;
		font-weight: 500;
		line-height: 1.333;
	}
	button {
		min-height: 60px;
		padding: 0;
		border: 1px solid #7d8181;
		border-radius: 10px;
		background: transparent;
		color: #ffffff;
		font: 500 2.25rem/1.11 var(--serif);
		cursor: pointer;
	}
	.chord,
	.guess {
		border: 0;
		background: #ffffff;
		color: var(--black);
	}
	.chord {
		background: var(--dot);
	}
	.caption {
		color: #b4b6b6;
		font-size: 0.875rem;
		line-height: 1.43;
		text-align: center;
	}
	.many button {
		font-size: 1.5rem;
	}
	.many {
		overflow-x: auto;
		grid-template-columns: 78px repeat(var(--columns), minmax(52px, 1fr));
	}
	@media (max-width: 480px) {
		.grid {
			gap: 6px;
		}
		button {
			font-size: 1.75rem;
		}
	}
</style>
