<script lang="ts">
	import Select from '@lostgradient/cinder/select';
	import { MODES, ROOT_KEYS, keyById, scalePitchClassSet } from '../music.ts';
	import NotePad from './note-pad.svelte';

	interface Props {
		id: string;
		keyId: string;
		notes: readonly number[];
		/** Choosing a key also chooses its notes. */
		onchange: (next: { keyId: string; notes: number[] }) => void;
	}
	let { id, keyId, notes, onchange }: Props = $props();

	const key = $derived(keyById(keyId));
	const root = $derived(keyId.split(':')[0]!);
	const scale = $derived([...scalePitchClassSet(key)].toSorted((a, b) => a - b));
	const matchesKey = $derived(
		scale.length === notes.length && scale.every((note) => notes.includes(note))
	);
	function choose(nextRoot: string, mode: string) {
		const next = keyById(nextRoot === 'chromatic' ? nextRoot : `${nextRoot}:${mode}`);
		onchange({ keyId: next.id, notes: [...scalePitchClassSet(next)].toSorted((a, b) => a - b) });
	}
</script>

<div class={['selects', { alone: key.tonicPc === null }]}>
	<Select
		{id}
		label="Key"
		options={ROOT_KEYS.map((entry) => ({ value: entry.id, label: entry.short }))}
		value={root}
		onchange={(event) => choose(event.currentTarget.value, key.mode)}
	/>
	<!-- All twelve notes have no mode to choose. -->
	{#if key.tonicPc !== null}
		<Select
			id={`${id}-mode`}
			label="Mode"
			options={MODES}
			value={key.mode}
			onchange={(event) => choose(root, event.currentTarget.value)}
		/>
	{/if}
</div>
<div class="notes">
	<div class="heading">
		<span class="field-label">Notes</span>
		{#if !matchesKey}
			<button type="button" class="reset" onclick={() => onchange({ keyId, notes: scale })}>
				{key.tonicPc === null ? 'All twelve' : 'Back to the key'}
			</button>
		{/if}
	</div>
	<NotePad
		label="Notes to practice"
		spelling={key.spelling}
		chosen={notes}
		onpress={(note) =>
			onchange({
				keyId,
				notes: notes.includes(note)
					? notes.filter((entry) => entry !== note)
					: [...notes, note].toSorted((a, b) => a - b)
			})}
	/>
</div>

<style>
	.selects {
		display: grid;
		/* A key is a letter, and a mode can be "Natural minor (Aeolian)". */
		grid-template-columns: 84px minmax(0, 1fr);
		gap: 12px;
	}
	.alone {
		grid-template-columns: minmax(0, 1fr);
	}
	.notes {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.heading {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}
	.reset {
		position: relative;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ink);
		font: 500 0.875rem/1.43 var(--sans);
		text-decoration: underline;
		text-underline-offset: 4px;
		cursor: pointer;
	}
	/* The words stay on the label's line; the target reaches 44 pixels around them. */
	.reset::after {
		content: '';
		position: absolute;
		inset: -14px -8px -10px;
	}
	/* Sideways the notes are as tall as the key and the setting under it. */
	@media (max-height: 560px) and (orientation: landscape) {
		.selects {
			grid-template-columns: 76px minmax(0, 1fr);
			gap: 8px;
		}
		.alone {
			grid-template-columns: minmax(0, 1fr);
		}
		.notes {
			grid-row: span 2;
			gap: 2px;
		}
		.notes :global(.pad button) {
			min-height: 56.5px;
		}
	}
</style>
