<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { Note, createMidiKey, identifyGuitarChords, type IdentifiedChord } from 'octavian';
	import Button from '@lostgradient/cinder/button';
	import Checkbox from '@lostgradient/cinder/checkbox';
	import Select from '@lostgradient/cinder/select';
	import { STRUM_STEP } from '../audio.ts';
	import { printedName } from '../chord-comparison.ts';
	import {
		DEFAULT_FILTERS,
		NECK_WINDOW,
		addBarre,
		belongsTo,
		changeFret,
		describeShape,
		filterLabels,
		firstVisibleFret,
		otherNames,
		readChordName,
		sameFrets,
		shapeNotes,
		shapeOnNeck,
		tuningFilterLabel,
		type NeckShape,
		type ShapeFilters
	} from '../chord-finder.ts';
	import type { ChordShape } from '../chord-voicings.ts';
	import { STANDARD_TUNING, sameTuning } from '../fretboard.ts';
	import { midiLabel } from '../music.ts';
	import { SavedTunings } from '../saved-tunings.svelte.ts';
	import { countOf } from '../practice-scope.ts';
	import { ShapeSearch } from '../shape-search.svelte.ts';
	import { SoundPlayer } from '../sound-player.svelte.ts';
	import ChoiceGroup from './choice-group.svelte';
	import ChordChart from './chord-chart.svelte';
	import FilterButton from './filter-button.svelte';
	import PlayButton from './play-button.svelte';
	import TuningSettings from './tuning-settings.svelte';

	const FRET_OPTIONS = Array.from({ length: 25 }, (_, fret) => ({
		value: String(fret),
		label: String(fret)
	}));

	let text = $state('C');
	let tuning = $state.raw<readonly number[]>(STANDARD_TUNING);
	let filters = $state.raw<ShapeFilters>(DEFAULT_FILTERS);
	let neck = $state.raw<NeckShape>({
		frets: [null, 3, 2, 0, 1, 0],
		fingers: [null, 3, 2, null, 1, null],
		barres: []
	});
	let startingFret = $state(1);
	/** Where a strum came from, and a count so the same strings can ring twice. */
	let strummed = $state<{ from: 'neck' | number; count: number }>({ from: 'neck', count: 0 });
	const finder = new ShapeSearch();
	const sound = new SoundPlayer();
	const saved = new SavedTunings();

	const reading = $derived(readChordName(text));
	/** A bass note chosen for one chord means nothing for a chord without it. */
	const bass = $derived(
		reading?.chord.notes.some((note) => note.chromaticIndex === filters.bassPitchClass)
			? filters.bassPitchClass
			: null
	);
	const labels = $derived(
		filterLabels({ ...filters, bassPitchClass: bass }, reading?.chord ?? null)
	);
	const search = $derived(
		reading ? { ...filters, bassPitchClass: bass, chord: reading.name, tuning } : null
	);
	const searchKey = $derived(JSON.stringify(search));
	const matches = $derived(identify(neck.frets));
	const notes = $derived(shapeNotes(neck.frets, tuning));
	const notesText = $derived(notes.map((note) => midiLabel(note, spelling)).join(', '));
	const spelling = $derived(
		reading?.chord.notes.some((note) => note.note.includes('b')) ? 'flat' : 'sharp'
	);
	/** False while a new name is being looked up, and when nothing in range can play it. */
	const fits = $derived(reading !== null && belongsTo(notes, reading.chord));
	const others = $derived(reading ? otherNames(matches, reading.chord.root.note) : []);
	const omitted = $derived(
		matches.find((match) => match.root === reading?.chord.root.note)?.omittedIntervals ?? []
	);
	const onNeck = $derived(finder.shapes.find((shape) => sameFrets(shape.frets, neck.frets)));
	const chordName = $derived(finder.search ? printedName(finder.search.chord) : '');
	const status = $derived.by(() => {
		if (!finder.search) return '';
		if (finder.busy) return 'Finding shapes.';
		if (finder.error) return '';
		if (finder.canceled) return 'Search stopped.';
		const count = countOf(finder.shapes.length, 'shape');
		return finder.done ? `${count}.` : `${count} so far.`;
	});

	/** Typing and tuning choose a new shape for the neck. Everything else leaves it alone. */
	let placeFirst = false;
	let mounted = $state(false);
	let searched = '';
	$effect(() => {
		const key = searchKey;
		if (key === searched) return;
		const wait = searched === '' ? 0 : 200;
		const timer = setTimeout(() => {
			searched = key;
			untrack(() => {
				if (!search) return finder.stop();
				const place = placeFirst;
				finder.start(search, (shape) => {
					if (place && shape) putOnNeck(shape);
				});
				placeFirst = false;
			});
		}, wait);
		return () => clearTimeout(timer);
	});
	onMount(() => {
		saved.load();
		mounted = true;
		return () => {
			finder.stop();
			sound.stop();
		};
	});

	function identify(frets: NeckShape['frets']): readonly IdentifiedChord[] {
		try {
			return identifyGuitarChords(frets, {
				tuning: { strings: tuning.map((midi) => Note.fromMidi(createMidiKey(midi))) },
				omissions: filters.omissions
			});
		} catch {
			return [];
		}
	}
	function putOnNeck(shape: ChordShape) {
		neck = shapeOnNeck(shape);
		startingFret = firstVisibleFret(shape.frets, NECK_WINDOW);
	}
	function edit(next: NeckShape) {
		neck = next;
		placeFirst = false;
		const found = identify(next.frets);
		// A shape can have several names. Keep the one already written if it is still right.
		if (!found.some((match) => match.name === reading?.name))
			text = printedName(found[0]?.name ?? '');
	}
	function changeTuning(next: readonly number[]) {
		if (sameTuning(next, tuning)) return;
		// The shape stays until one for the new tuning is found, unless it has the wrong strings.
		if (next.length !== tuning.length) {
			neck = { frets: next.map(() => null), fingers: [], barres: [] };
			startingFret = 1;
		}
		tuning = [...next];
		placeFirst = true;
	}
	function filter(next: Partial<ShapeFilters>) {
		filters = { ...filters, ...next };
	}
	function playStrings(midi: readonly number[]) {
		sound.play({ instrument: 'string', notes: midi.map((note) => [note]), step: STRUM_STEP });
	}
	function strum(from: 'neck' | number, midi: readonly number[]) {
		if (midi.length === 0) return;
		playStrings(midi);
		strummed = { from, count: strummed.count + 1 };
	}
</script>

<main class="page">
	<h1 class="cinder-sr-only">Chord finder</h1>
	<section class="card finder" aria-label="Chord">
		<div class="screen neck">
			<div class="chart">
				<ChordChart
					{tuning}
					frets={neck.frets}
					fingers={neck.fingers.length ? neck.fingers : (onNeck?.fingers ?? [])}
					barres={neck.barres.length ? neck.barres : (onNeck?.barres ?? [])}
					root={reading?.chord.root.chromaticIndex}
					strum={strummed.from === 'neck' ? strummed.count : 0}
					bind:startingFret
					fretCount={NECK_WINDOW}
					label={`The shape on the neck: ${describeShape(neck.frets, tuning)}`}
					onFretChange={(index, fret) => edit(changeFret(neck, index, fret))}
					onBarreChange={(barre) => edit(addBarre(neck, barre))}
					onTuningChange={changeTuning}
					onStringPlay={(midi) => playStrings([midi])}
				/>
			</div>
		</div>
		<div class="words">
			<div class="naming">
				<label class="field-label" for="chord-name">Chord name</label>
				<div class="name">
					<input
						id="chord-name"
						readonly={!mounted}
						autocomplete="off"
						autocapitalize="off"
						autocorrect="off"
						spellcheck="false"
						style:--letters={Math.max(1, text.length)}
						aria-invalid={text.trim() !== '' && !reading}
						aria-describedby="chord-notes"
						value={text}
						oninput={(event) => {
							text = event.currentTarget.value;
							placeFirst = true;
						}}
					/>
					<PlayButton
						class="edged"
						size={72}
						label="Play this shape"
						disabled={notes.length === 0 || (text.trim() !== '' && !reading)}
						onclick={() => strum('neck', notes)}
					/>
				</div>
				<p id="chord-notes" aria-live="polite">
					{#if text.trim() !== '' && !reading}
						No chord goes by that name. Try C, Dm7, F♯maj7 or C/E.
					{:else if notes.length === 0}
						{reading ? 'Nothing is on the neck.' : 'Every string is muted. Tap the neck to start.'}
					{:else if !reading}
						{notesText}. No chord has exactly these notes.
					{:else if !fits}
						The neck still shows {matches[0] ? printedName(matches[0].name) : 'another chord'}.
					{:else}
						{notesText}.
						{#if omitted.length}Left out: {omitted.join(', ')}.{/if}
						{#if others.length}Also called {others.join(' or ')}.{/if}
					{/if}
				</p>
				{#if sound.message}<p role="status">{sound.message}</p>{/if}
			</div>
			<p>
				Type a name to see its shapes, or tap the neck to find out what you are playing. Each one
				updates the other. Retune a string and the chord stays put. The shapes change to fit the new
				tuning.
			</p>
		</div>
	</section>

	<section class="ways" aria-labelledby="ways-heading">
		<div class="heading">
			<h2 id="ways-heading">{chordName ? `Ways to play ${chordName}` : 'Ways to play it'}</h2>
			<div class="filters" role="group" aria-label="Narrow the shapes">
				<FilterButton value={labels.bass} label="Bass note" changed={bass !== null}>
					<ChoiceGroup
						id="finder-bass"
						label="Lowest note"
						options={[
							{ value: 'any', label: 'Any' },
							...(reading?.chord.notes ?? []).map((note) => ({
								value: String(note.chromaticIndex),
								label: printedName(note.note)
							}))
						]}
						value={bass === null ? 'any' : String(bass)}
						onchange={(value) => filter({ bassPitchClass: value === 'any' ? null : Number(value) })}
					/>
				</FilterButton>
				<FilterButton
					value={labels.frets}
					label="Frets"
					changed={filters.minFret !== 0 || filters.maxFret !== 22}
				>
					<div class="pair">
						<Select
							id="finder-first-fret"
							label="First fret"
							options={FRET_OPTIONS}
							value={String(filters.minFret)}
							onchange={(event) => {
								const minFret = Number(event.currentTarget.value);
								filter({ minFret, maxFret: Math.max(minFret, filters.maxFret) });
							}}
						/>
						<Select
							id="finder-last-fret"
							label="Last fret"
							options={FRET_OPTIONS}
							value={String(filters.maxFret)}
							onchange={(event) => {
								const maxFret = Number(event.currentTarget.value);
								filter({ maxFret, minFret: Math.min(maxFret, filters.minFret) });
							}}
						/>
					</div>
				</FilterButton>
				<FilterButton value={labels.span} label="Span" changed={filters.maxFretSpan !== 3}>
					<ChoiceGroup
						id="finder-span"
						label="Frets a hand may stretch"
						options={[0, 1, 2, 3, 4, 5].map((span) => ({ value: span, label: String(span) }))}
						value={filters.maxFretSpan}
						onchange={(maxFretSpan) => filter({ maxFretSpan })}
					/>
				</FilterButton>
				<FilterButton
					value={labels.fingers}
					label="Fingers"
					changed={filters.availableFingers !== 4}
				>
					<ChoiceGroup
						id="finder-fingers"
						label="Fingers to use"
						options={[1, 2, 3, 4].map((count) => ({ value: count, label: String(count) }))}
						value={filters.availableFingers}
						onchange={(availableFingers) => filter({ availableFingers })}
					/>
				</FilterButton>
				<FilterButton
					value={labels.shape}
					label="Shape"
					changed={!filters.allowBarres || !filters.allowOpen || !filters.allowMuted}
				>
					<Checkbox
						id="finder-barres"
						label="Barres"
						checked={filters.allowBarres}
						onValueChange={(allowBarres: boolean) => filter({ allowBarres })}
					/>
					<Checkbox
						id="finder-open"
						label="Open strings"
						checked={filters.allowOpen}
						onValueChange={(allowOpen: boolean) => filter({ allowOpen })}
					/>
					<Checkbox
						id="finder-muted"
						label="Muted strings"
						checked={filters.allowMuted}
						onValueChange={(allowMuted: boolean) => filter({ allowMuted })}
					/>
				</FilterButton>
				<FilterButton
					value={labels.tones}
					label="Chord tones"
					changed={filters.omissions !== 'none'}
				>
					<ChoiceGroup
						id="finder-tones"
						label="Chord tones"
						options={[
							{ value: 'none', label: 'All of them' },
							{ value: 'practical', label: 'Some left out' }
						]}
						value={filters.omissions}
						onchange={(omissions) => filter({ omissions })}
					/>
					<p>Players often leave out the fifth, or the root when a bass player has it.</p>
				</FilterButton>
				<FilterButton
					value={tuningFilterLabel(tuning, saved.items)}
					label="Tuning"
					changed={!sameTuning(tuning, STANDARD_TUNING)}
				>
					<TuningSettings
						id="finder-tuning"
						{tuning}
						{saved}
						onchange={(next, heard) => {
							changeTuning(next);
							playStrings(heard);
						}}
					/>
				</FilterButton>
			</div>
		</div>

		{#if finder.error}
			<p role="alert">{finder.error}</p>
		{:else if finder.search && finder.done && !finder.canceled && finder.shapes.length === 0}
			<p>No shapes fit. Try more frets, a wider span, or any bass note.</p>
		{:else if !reading}
			<p>Shapes appear here once the chord has a name.</p>
		{/if}
		<ul class="shapes" aria-busy={finder.busy}>
			{#each finder.shapes as shape, index (shape.frets.join())}
				{const current = $derived(shape === onNeck)}
				<li class={{ current }}>
					<div class="screen shape">
						<ChordChart
							tuning={finder.search?.tuning ?? tuning}
							frets={shape.frets}
							fingers={shape.fingers}
							barres={shape.barres}
							root={reading?.chord.root.chromaticIndex}
							strum={strummed.from === index ? strummed.count : 0}
							startingFret={firstVisibleFret(shape.frets, 4)}
							fretCount={Math.max(4, (finder.search?.maxFretSpan ?? 3) + 1)}
							label={describeShape(shape.frets, finder.search?.tuning ?? tuning)}
						/>
						<button
							type="button"
							class="choose"
							aria-label={`Put shape ${index + 1} on the neck`}
							aria-pressed={current}
							onclick={() => putOnNeck(shape)}
						></button>
					</div>
					<div class="about">
						<span>
							{current ? 'On the neck now' : `Bass ${printedName(shape.bass)}`}
							{#if shape.omittedIntervals.length}
								<br />Without {shape.omittedIntervals.join(', ')}
							{/if}
						</span>
						<PlayButton
							tone="list"
							size={44}
							label={`Play shape ${index + 1}`}
							onclick={() => strum(index, shape.midi)}
						/>
					</div>
				</li>
			{/each}
		</ul>
		<div class="foot">
			<div>
				{#if finder.shapes.length}<p>
						Ringed dots are the root. Numbers on the dots are fingers, and numbers above are frets.
					</p>{/if}
				<p role="status">{status}</p>
			</div>
			{#if finder.busy}
				<Button variant="secondary" onclick={() => finder.cancel()}>Stop searching</Button>
			{:else if finder.shapes.length && !finder.done}
				<Button variant="secondary" onclick={() => finder.more()}>Load more shapes</Button>
			{/if}
		</div>
	</section>
</main>

<style>
	.finder {
		flex-direction: row;
		flex-wrap: wrap;
		align-items: stretch;
	}
	.neck {
		flex: 1 1 460px;
		min-width: 0;
		display: grid;
		place-items: center;
	}
	.chart {
		box-sizing: border-box;
		width: 100%;
		max-width: 420px;
		padding: 16px 20px 14px;
	}
	.words {
		flex: 1 1 460px;
		min-width: 0;
		box-sizing: border-box;
		padding: 18px 18px 14px 26px;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 24px;
	}
	.naming {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.name {
		display: flex;
		align-items: center;
		gap: 18px;
		padding-bottom: 12px;
		border-bottom: 2px solid var(--ink);
	}
	.name:focus-within {
		box-shadow: 0 2px 0 var(--ink);
	}
	.name :global(.edged) {
		box-shadow: 0 0 0 1.5px var(--ink);
	}
	/* The name fills the line it is on, and a long one gets smaller rather than running out. */
	input {
		flex: 1 1 0;
		min-width: 0;
		width: 100%;
		height: 120px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--ink);
		font: 500 128px/120px var(--serif);
		font-size: clamp(36px, min(128px, 760px / var(--letters)), 128px);
		letter-spacing: -0.03em;
	}
	input:focus {
		outline: none;
	}
	p {
		margin: 0;
		color: var(--subtle);
		line-height: 1.5;
	}
	.ways {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	/* Side by side, the filters would jump to a second line for every name longer than "C". */
	.heading {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px 24px;
	}
	h2 {
		margin: 0;
		font: 500 2rem/1.25 var(--serif);
		letter-spacing: -0.01em;
	}
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.pair {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
	}
	.shapes {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(50% - 8px, 260px), 1fr));
		gap: 20px 16px;
	}
	.shapes:empty {
		display: none;
	}
	li {
		border-radius: 9px;
	}
	.current {
		outline: 3px solid var(--ink);
		outline-offset: 4px;
	}
	.shape {
		padding: 8%;
	}
	.choose {
		position: absolute;
		inset: 0;
		border: 0;
		border-radius: inherit;
		background: transparent;
		cursor: pointer;
	}
	.choose:hover {
		box-shadow: inset 0 0 0 2px #ffffff;
	}
	.choose:focus-visible {
		outline: 3px solid var(--dot);
		outline-offset: -3px;
	}
	.about {
		min-height: 44px;
		margin-top: 8px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		color: var(--subtle);
		font-size: 0.9375rem;
		line-height: 1.333;
	}
	@media (max-width: 860px) {
		.words {
			padding: 12px 18px 18px;
		}
		input {
			font-size: clamp(32px, min(128px, 100vw / var(--letters)), 128px);
		}
	}
</style>
