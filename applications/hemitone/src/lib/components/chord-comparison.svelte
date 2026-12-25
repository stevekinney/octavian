<script lang="ts">
	import type { ComparedColumn, ComparedNote } from '../chord-comparison.ts';
	import { spokenName } from '../music.ts';

	interface Props {
		columns: readonly ComparedColumn[];
		/** Left out when one chord is shown by itself. */
		sentence?: string;
		onplay: (midi: number) => void;
	}
	let { columns, sentence, onplay }: Props = $props();
	const rows = $derived(
		(
			[
				{ side: 'chord', label: 'Answer' },
				{ side: 'guess', label: 'Guess' }
			] as const
		).filter(({ side }) => columns.some((column) => column[side]))
	);
	const alone = $derived(rows.length === 1);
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
	{#if sentence}<p>{sentence}</p>{/if}
	<div class={['grid', { many: columns.length > 4, alone }]} style:--columns={columns.length}>
		{#each rows as { side, label } (side)}
			{#if !alone}<span class="label">{label}</span>{/if}
			{#each columns as column, index (index)}
				{@render cell(column[side], side, column.differs)}
			{/each}
		{/each}
		{#if columns.some((column) => column.caption)}
			{#if !alone}<span></span>{/if}
			{#each columns as column, index (index)}
				<span class="caption">
					{column.caption}
				</span>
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
	.alone {
		grid-template-columns: repeat(var(--columns), minmax(0, 1fr)) !important;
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
	@media (max-width: 640px) and (orientation: portrait),
		(max-height: 560px) and (orientation: landscape) {
		.comparison {
			flex: 1 1 300px;
		}
		p {
			margin-bottom: 8px;
			font-size: 1rem;
			line-height: 1.375;
		}
		.grid {
			grid-template-columns: 60px repeat(var(--columns), minmax(0, 1fr));
			gap: 5px;
		}
		.label {
			font-size: 0.875rem;
			line-height: 1.2;
		}
		.caption {
			font-size: 0.8125rem;
			line-height: 1.25;
		}
		button {
			min-height: 44px;
			font-size: 1.5rem;
		}
	}
	/* Its last line sits level with the button beside it. */
	@media (max-height: 560px) and (orientation: landscape) {
		.comparison {
			display: flex;
			flex-direction: column;
			justify-content: space-between;
		}
	}
	@media (max-width: 350px) and (orientation: portrait),
		(max-width: 760px) and (max-height: 560px) and (orientation: landscape) {
		p {
			font-size: 0.9375rem;
			line-height: 1.3;
		}
		.grid {
			grid-template-columns: 58px repeat(var(--columns), minmax(0, 1fr));
			gap: 4px;
		}
		.caption {
			font-size: 0.75rem;
			line-height: 1.2;
		}
	}
	/* Many small Android phones are 640 wide held sideways. */
	@media (max-width: 680px) and (max-height: 560px) and (orientation: landscape) {
		p {
			margin-bottom: 6px;
			font-size: 0.875rem;
			line-height: 1.25;
		}
	}
</style>
