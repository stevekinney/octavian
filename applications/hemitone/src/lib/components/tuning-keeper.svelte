<script lang="ts">
	import { tick } from 'svelte';
	import Button from '@lostgradient/cinder/button';
	import Input from '@lostgradient/cinder/input';
	import { TUNINGS, sameTuning } from '../fretboard.ts';
	import type { SavedTunings } from '../saved-tunings.svelte.ts';

	/** Saves a custom tuning under a name, or removes a saved one. Shows nothing for a common one. */
	interface Props {
		/** The tuning menu, which takes the focus when a button here goes away. */
		menu: string;
		tuning: readonly number[];
		saved: SavedTunings;
	}
	let { menu, tuning, saved }: Props = $props();

	let name = $state('');
	const preset = $derived(TUNINGS.some((entry) => sameTuning(entry.notes, tuning)));
	const kept = $derived(preset ? undefined : saved.matching(tuning));
	const base = $derived(saved.items.find((entry) => entry.id === saved.base));

	async function finish(done: boolean) {
		if (!done) return;
		name = '';
		await tick();
		document.getElementById(menu)?.focus();
	}
</script>

{#if !preset && !kept}
	<form
		onsubmit={(event) => {
			event.preventDefault();
			finish(saved.save(name, tuning));
		}}
	>
		<div class="name">
			<Input
				id={`${menu}-name`}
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

<style>
	.actions,
	form {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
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
