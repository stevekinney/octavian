<script lang="ts">
	import { tick } from 'svelte';
	import Button from '@lostgradient/cinder/button';
	import Input from '@lostgradient/cinder/input';
	import Select from '@lostgradient/cinder/select';
	import {
		FEWEST_STRINGS,
		HIGHEST_OPEN_STRING,
		LOWEST_OPEN_STRING,
		MOST_STRINGS,
		TUNINGS,
		sameTuning,
		tuningSpelling,
		withLowerString
	} from '../fretboard.ts';
	import { midiLabel, spokenName } from '../music.ts';
	import type { SavedTunings } from '../saved-tunings.svelte.ts';

	interface Props {
		id: string;
		tuning: readonly number[];
		saved: SavedTunings;
		/** Show a control for each string. Leave it out where the strings are tuned on the neck. */
		strings?: boolean;
		/** `heard` is what changed: the one string that moved, or all of them. */
		onchange: (tuning: readonly number[], heard: readonly number[]) => void;
	}
	let { id, tuning, saved, strings = false, onchange }: Props = $props();

	let name = $state('');
	const preset = $derived(TUNINGS.find((entry) => sameTuning(entry.notes, tuning)));
	const kept = $derived(preset ? undefined : saved.matching(tuning));
	const base = $derived(saved.items.find((entry) => entry.id === saved.base));
	const custom = $derived(!preset && !kept);
	const spelling = $derived(tuningSpelling(tuning));
	const options = $derived([
		...TUNINGS.map((entry) => ({ value: entry.id, label: entry.label })),
		...saved.items.map((entry) => ({ value: entry.id, label: entry.name })),
		...(custom ? [{ value: 'custom', label: 'Custom' }] : [])
	]);

	function choose(value: string) {
		const own = saved.items.find((entry) => entry.id === value);
		const notes = own?.notes ?? TUNINGS.find((entry) => entry.id === value)?.notes;
		if (!notes) return;
		saved.base = own?.id;
		saved.message = '';
		onchange([...notes], notes);
	}
	function retune(index: number, midi: number) {
		onchange(tuning.with(index, midi), [midi]);
	}
	function addString() {
		const next = withLowerString(tuning);
		onchange(next, [next[0]!]);
	}
	/** Saving and removing take away the button that was pressed, so the menu gets the focus. */
	async function finish(done: boolean) {
		if (!done) return;
		name = '';
		await tick();
		document.getElementById(id)?.focus();
	}
</script>

<div class="tuning-settings">
	<Select
		{id}
		label="Tuning"
		{options}
		value={preset?.id ?? kept?.id ?? 'custom'}
		onchange={(event) => choose(event.currentTarget.value)}
	/>
	{#if strings}
		<div
			class="strings"
			role="group"
			aria-label="Strings, low to high"
			style:--half={Math.ceil(tuning.length / 2)}
		>
			{#each tuning as midi, index (tuning.length - index)}
				{const number = $derived(tuning.length - index)}
				{const label = $derived(midiLabel(midi, spelling))}
				<div class="string" role="group" aria-label={`String ${number}`}>
					<button
						type="button"
						aria-label={`Tune string ${number} up`}
						disabled={midi >= HIGHEST_OPEN_STRING}
						onclick={() => retune(index, midi + 1)}
					>
						<svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
							<path d="M3 9h12M9 3v12" />
						</svg>
					</button>
					<span class="note" aria-hidden="true">{label}</span>
					<span class="cinder-sr-only" aria-live="polite">{spokenName(label)}</span>
					<button
						type="button"
						aria-label={`Tune string ${number} down`}
						disabled={midi <= LOWEST_OPEN_STRING}
						onclick={() => retune(index, midi - 1)}
					>
						<svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
							<path d="M3 9h12" />
						</svg>
					</button>
				</div>
			{/each}
		</div>
		<div class="count">
			<span aria-live="polite">{tuning.length} strings</span>
			<div class="actions">
				<Button
					variant="secondary"
					disabled={tuning.length <= FEWEST_STRINGS}
					onclick={() => onchange(tuning.slice(1), [])}
				>
					Remove lowest
				</Button>
				<Button
					variant="secondary"
					disabled={tuning.length >= MOST_STRINGS || tuning[0]! <= LOWEST_OPEN_STRING}
					onclick={addString}
				>
					Add lower
				</Button>
			</div>
		</div>
	{/if}
	{#if custom}
		<form
			onsubmit={(event) => {
				event.preventDefault();
				finish(saved.save(name, tuning));
			}}
		>
			<div class="name">
				<Input
					id={`${id}-name`}
					label="Name it to keep it"
					autocomplete="off"
					bind:value={name}
					error={saved.message}
				/>
			</div>
			<div class="actions">
				<Button type="submit" variant="secondary">Save</Button>
				{#if base}
					<Button variant="secondary" onclick={() => finish(saved.update(base, tuning))}>
						Update {base.name}
					</Button>
				{/if}
			</div>
		</form>
	{:else}
		{#if kept}
			<div class="actions">
				<Button variant="secondary" onclick={() => finish(saved.remove(kept.id))}>
					Remove {kept.name}
				</Button>
			</div>
		{/if}
		{#if saved.message}<p role="status">{saved.message}</p>{/if}
	{/if}
</div>

<style>
	.tuning-settings {
		container-type: inline-size;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.strings {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(44px, 1fr));
		gap: 6px;
	}
	/* Seven or eight do not fit across a phone, so they go in two even rows. */
	@container (max-width: 390px) {
		.strings:has(> :nth-child(7)) {
			grid-template-columns: repeat(var(--half), minmax(0, 1fr));
		}
	}
	.string {
		min-width: 0;
		border: 1px solid var(--control);
		border-radius: 10px;
		display: flex;
		flex-direction: column;
		align-items: stretch;
	}
	button {
		height: 44px;
		padding: 0;
		border: 0;
		border-radius: 9px;
		background: transparent;
		color: var(--ink);
		display: grid;
		place-items: center;
		cursor: pointer;
		touch-action: manipulation;
	}
	button:hover:not(:disabled) {
		background: color-mix(in srgb, var(--ink) 8%, transparent);
	}
	button:disabled {
		opacity: 0.4;
		cursor: default;
	}
	path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}
	.note {
		font: 500 1.5rem/2rem var(--serif);
		text-align: center;
		white-space: nowrap;
	}
	.count,
	.actions,
	form {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.count {
		align-items: center;
		justify-content: space-between;
	}
	form {
		align-items: flex-end;
		margin: 0;
	}
	.name {
		flex: 1 1 160px;
		min-width: 0;
	}
	p {
		margin: 0;
		color: var(--subtle);
	}
</style>
