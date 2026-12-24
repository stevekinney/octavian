<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import Checkbox from '@lostgradient/cinder/checkbox';
	import CheckboxGroup from '@lostgradient/cinder/checkbox-group';
	import Select from '@lostgradient/cinder/select';
	import {
		answerLabel,
		chordFullName,
		chordMidi,
		chordOptions,
		chordSummary,
		chordSymbol,
		compareChords,
		soundsTheSame,
		type ChordSettings
	} from '../chord-comparison.ts';
	import {
		CHORD_QUALITIES,
		CHORD_ROOTS,
		CHORD_TYPES,
		chordQualityLabel,
		supportedInversions,
		type ChordInversion,
		type ChordQuestion,
		evenColumns
	} from '../chord-training.ts';
	import {
		DrillSession,
		groupMixUps,
		pickOne,
		randomFrom,
		saveAnswer,
		saveSet,
		timesLabel
	} from '../learning/drills/index.ts';
	import { KEYS, spokenName } from '../music.ts';
	import { DEFAULT_SET_LENGTH, SET_LENGTHS, countOf, isPageShortcut } from '../practice-scope.ts';
	import { SoundPlayer } from '../sound-player.svelte.ts';
	import AdvanceTimer from './advance-timer.svelte';
	import AnswerButton from './answer-button.svelte';
	import BarMarker from './bar-marker.svelte';
	import BarPicture from './bar-picture.svelte';
	import ChoiceGroup from './choice-group.svelte';
	import ChordComparison from './chord-comparison.svelte';
	import DrillToolbar from './drill-toolbar.svelte';
	import DrillVerdict from './drill-verdict.svelte';
	import HeardSound from './heard-sound.svelte';
	import ListeningStage from './listening-stage.svelte';
	import NextButton from './next-button.svelte';
	import SetReview from './set-review.svelte';
	import SetScore from './set-score.svelte';
	import SettingsDrawer from './settings-drawer.svelte';

	interface Props {
		seed: string | null;
		focus: readonly string[];
	}
	let { seed, focus }: Props = $props();

	/** The answers belong to the question, so changing settings never changes the one on screen. */
	type Asked = { readonly chord: ChordQuestion; readonly options: readonly ChordQuestion[] };
	const ADVANCE_AFTER = 1600;

	const random = untrack(() => randomFrom(seed));
	const sound = new SoundPlayer();

	let settings = $state.raw<ChordSettings>({
		mode: 'fixed',
		root: 0,
		keyId: 'C',
		octave: 4,
		inversion: 0,
		sevenths: false,
		types: ['basic'],
		qualities: ['major', 'minor', 'diminished', 'augmented'],
		setLength: DEFAULT_SET_LENGTH
	});
	let only = $state.raw<readonly string[] | null>(untrack(() => (focus.length > 0 ? focus : null)));
	let ready = $state(false);
	let settingsOpen = $state(false);
	let rings = $state(0);
	let settingsButton = $state<HTMLButtonElement | null>(null);
	let playButton = $state<HTMLButtonElement | null>(null);

	const options = $derived(chordOptions(settings, only));
	const summary = $derived(chordSummary(settings, options, only !== null));

	const session = new DrillSession<Asked, ChordQuestion>({
		draw: () => {
			const chord = pickOne(options, random);
			return chord ? { chord, options } : null;
		},
		isCorrect: ({ chord }, answer) => soundsTheSame(chord, answer),
		setLength: () => settings.setLength,
		advanceAfter: ADVANCE_AFTER,
		onask: ({ chord }) => hear(chord),
		onanswer: ({ question, answer, correct }, responseTime) =>
			saveAnswer('chord-training', {
				at: Date.now(),
				responseTime,
				subject: question.chord.answer,
				answer: answer.answer,
				correct,
				subjectNotes: chordMidi(question.chord),
				answerNotes: chordMidi(answer)
			}),
		onfinish: (answers) => {
			sound.stop();
			if (answers.length === 0) return;
			saveSet({
				at: Date.now(),
				drill: 'chord-training',
				summary,
				right: answers.filter((entry) => entry.correct).length,
				total: answers.length
			});
		}
	});

	const empty = $derived(options.length === 0);
	const listening = $derived(session.phase === 'idle' || session.phase === 'ask');
	const answered = $derived(session.phase === 'right' || session.phase === 'missed');
	const asked = $derived(session.question);
	const guess = $derived(session.answer);
	const shownOptions = $derived(session.phase === 'idle' || !asked ? options : asked.options);
	const comparison = $derived(
		session.phase === 'missed' && asked && guess ? compareChords(asked.chord, guess) : null
	);
	const prompt = $derived(
		sound.message ||
			(empty
				? 'Choose chord types and qualities that overlap'
				: session.phase === 'ask'
					? 'Which chord is it?'
					: 'Press Start to begin')
	);
	const hint = $derived(
		session.phase === 'missed' ? 'Press any answer to hear it. Nothing you play now is scored.' : ''
	);
	const settingsNote = $derived(
		empty
			? 'Choose chord types and qualities that overlap.'
			: session.phase === 'ask' || answered
				? 'Changes start with the next question.'
				: countOf(options.length, 'chord')
	);
	const announcement = $derived.by(() => {
		if (!answered || !asked || !guess) return '';
		return session.phase === 'right'
			? `Correct, ${spokenName(chordFullName(asked.chord))}.`
			: `Not quite. The chord is ${spokenName(chordFullName(asked.chord))}. You guessed ${spokenName(chordFullName(guess))}. ${comparison?.sentence ?? ''}`;
	});
	const misses = $derived(session.answers.filter((entry) => !entry.correct));
	const mixUps = $derived(
		groupMixUps(misses, (entry) => `${entry.question.chord.answer}>${entry.answer.answer}`)
	);
	const review = $derived([
		...new Set(misses.flatMap((entry) => [entry.question.chord.answer, entry.answer.answer]))
	]);
	const inversions = $derived(
		supportedInversions(
			settings.mode === 'diatonic'
				? settings.sevenths
					? 4
					: 3
				: Math.max(3, ...options.map((option) => option.chord.size))
		)
	);

	onMount(() => {
		ready = true;
		return () => {
			session.dispose();
			sound.stop();
		};
	});

	$effect(() => {
		if (session.phase !== 'ask' || !playButton) return;
		if (document.activeElement === document.body) playButton.focus({ preventScroll: true });
	});

	let wasOpen = false;
	$effect(() => {
		if (settingsOpen === wasOpen) return;
		wasOpen = settingsOpen;
		untrack(() => (settingsOpen ? session.hold() : session.release()));
	});

	function play(...chords: ChordQuestion[]) {
		sound.play({ instrument: 'mallet', notes: chords.map(chordMidi), step: 1.1 });
	}
	function hear(chord: ChordQuestion) {
		rings += 1;
		play(chord);
	}
	function press(option: ChordQuestion) {
		if (session.phase === 'missed') play(option);
		else session.guess(option);
	}
	function change(next: Partial<ChordSettings>) {
		settings = { ...settings, ...next };
		// The set length and octave still apply to a set of missed chords; the rest replaces it.
		if (!('setLength' in next || 'octave' in next || 'inversion' in next)) only = null;
		const last = inversions.at(-1)!.value;
		if (settings.inversion > last) settings = { ...settings, inversion: last };
	}
	async function restart() {
		session.start();
		await tick();
		playButton?.focus({ preventScroll: true });
	}
	async function backToUsual() {
		only = null;
		if (session.phase !== 'idle' || session.answers.length > 0) return restart();
		await tick();
		playButton?.focus({ preventScroll: true });
	}
	function toggled<Value>(list: readonly Value[], value: Value, on: boolean): Value[] {
		return on ? [...list, value] : list.filter((entry) => entry !== value);
	}
	function markFor(option: ChordQuestion) {
		if (!answered || !asked) return null;
		if (option.answer === asked.chord.answer) return 'right';
		return session.phase === 'missed' && option.answer === guess?.answer ? 'wrong' : null;
	}
	function handleKeydown(event: KeyboardEvent) {
		if (settingsOpen || !isPageShortcut(event)) return;
		const option = /^[1-9]$/.test(event.key) ? shownOptions[Number(event.key) - 1] : undefined;
		if (option && (session.phase === 'ask' || session.phase === 'missed')) press(option);
		else if (event.key.toLowerCase() === 'r' && asked && session.phase !== 'done')
			hear(asked.chord);
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<main class="page">
	<h1 class="cinder-sr-only">Chord training</h1>
	<DrillToolbar
		{summary}
		{session}
		setLength={settings.setLength}
		bind:settingsButton
		onopen={() => (settingsOpen = true)}
		onrestart={restart}
		back={only && { label: 'Back to usual chords', onclick: backToUsual }}
	/>
	<p class="cinder-sr-only" role="status">{announcement}</p>

	<section class="card" aria-label="Question">
		<div class={['screen stage', { listening }]}>
			{#if listening}
				<ListeningStage
					{prompt}
					problem={empty || sound.message !== ''}
					asking={session.phase === 'ask'}
					playLabel={session.phase === 'ask' ? 'Play the chord again' : 'Start'}
					disabled={!ready || empty}
					{rings}
					chord
					bind:playButton
					onplay={() => (session.phase === 'ask' && asked ? hear(asked.chord) : session.start())}
				/>
			{:else if answered && asked && guess}
				<div class="answer">
					<div class="words">
						<DrillVerdict correct={session.phase === 'right'} />
						<HeardSound
							name={chordSymbol(asked.chord)}
							caption={`${chordFullName(asked.chord)}, the chord`}
							tone="note"
							size={72}
							playLabel={`Play ${spokenName(chordFullName(asked.chord))}`}
							onplay={() => play(asked.chord)}
						/>
						{#if session.phase === 'missed'}
							<HeardSound
								name={chordSymbol(guess)}
								caption={`${chordFullName(guess)}, your guess`}
								tone="guess"
								size={72}
								playLabel={`Play ${spokenName(chordFullName(guess))}`}
								onplay={() => play(guess)}
							/>
							<div class="actions">
								<NextButton
									label={session.isLastAnswer ? 'See your set' : 'Next chord'}
									onclick={() => session.next()}
								/>
							</div>
						{/if}
					</div>
					{#if comparison}
						<ChordComparison
							{...comparison}
							onplay={(midi) => sound.play({ instrument: 'mallet', notes: [[midi]] })}
						/>
					{:else}
						<BarPicture>
							{#each chordMidi(asked.chord) as note, index (note)}
								<BarMarker pitchClass={note % 12} y={50} size={24} delay={index * 0.07} />
							{/each}
						</BarPicture>
					{/if}
				</div>
				{#if session.phase === 'right'}<AdvanceTimer milliseconds={ADVANCE_AFTER} />{/if}
			{:else}
				<div class="answer">
					<SetScore
						heading="Set finished"
						right={session.rightCount}
						total={session.answers.length}
						note={mixUps.length
							? 'Your misses are below. Play any pair to compare.'
							: 'No misses in this set.'}
					/>
				</div>
			{/if}
		</div>

		{#if session.phase === 'done'}
			<SetReview
				rows={mixUps.map(({ entry, count }) => ({
					id: `${entry.question.chord.answer}>${entry.answer.answer}`,
					asked: chordSymbol(entry.question.chord),
					answered: chordSymbol(entry.answer),
					times: timesLabel(count),
					play: () => play(entry.question.chord, entry.answer)
				}))}
				practiceLabel={`Practice these ${review.length} chords`}
				onpractice={() => {
					only = review;
					session.start();
				}}
				onagain={() => session.start()}
			/>
		{:else}
			<div class="frame">
				<div
					class="choices"
					role="group"
					aria-label="Choose the chord"
					style:--columns={evenColumns(shownOptions.length, 4)}
				>
					{#each shownOptions as option, index (option.answer)}
						<AnswerButton
							large
							shortcut={index < 9 ? String(index + 1) : undefined}
							label={answerLabel(option, shownOptions)}
							spoken={spokenName(chordFullName(option))}
							mark={markFor(option)}
							disabled={session.phase === 'idle' || session.phase === 'right'}
							onclick={() => press(option)}
						/>
					{/each}
				</div>
			</div>
		{/if}
	</section>
	{#if hint}<p
			class={['hint', { problem: sound.message }]}
			role={sound.message ? 'status' : undefined}
		>
			{hint}
		</p>{/if}
</main>

<SettingsDrawer bind:open={settingsOpen} note={settingsNote} triggerRef={settingsButton}>
	<ChoiceGroup
		id="chord-mode"
		label="Chords from"
		options={[
			{ value: 'fixed', label: 'One root' },
			{ value: 'diatonic', label: 'One key' }
		]}
		value={settings.mode}
		onchange={(mode) => change({ mode })}
	/>
	{#if settings.mode === 'fixed'}
		<Select
			id="chord-root"
			label="Root"
			options={CHORD_ROOTS.map((root) => ({ value: String(root.pc), label: root.name }))}
			value={String(settings.root)}
			onchange={(event) => change({ root: Number(event.currentTarget.value) })}
		/>
	{:else}
		<Select
			id="chord-key"
			label="Key"
			options={KEYS.filter((key) => key.tonicPc !== null).map((key) => ({
				value: key.id,
				label: key.label
			}))}
			value={settings.keyId}
			onchange={(event) => change({ keyId: event.currentTarget.value })}
		/>
	{/if}
	<ChoiceGroup
		id="chord-octave"
		label="Octave"
		options={[3, 4, 5].map((octave) => ({ value: octave, label: String(octave) }))}
		value={settings.octave}
		onchange={(octave) => change({ octave })}
	/>
	<Select
		id="chord-inversion"
		label="Inversion"
		options={inversions.map((option) => ({ value: String(option.value), label: option.label }))}
		value={String(settings.inversion)}
		onchange={(event) => change({ inversion: Number(event.currentTarget.value) as ChordInversion })}
	/>
	{#if settings.mode === 'fixed'}
		<CheckboxGroup id="chord-types" label="Chord types">
			<div class="checks one">
				{#each CHORD_TYPES as type (type.value)}
					<Checkbox
						label={type.label}
						checked={settings.types.includes(type.value)}
						onValueChange={(on) => change({ types: toggled(settings.types, type.value, on) })}
					/>
				{/each}
			</div>
		</CheckboxGroup>
		<CheckboxGroup id="chord-qualities" label="Chord qualities">
			<div class="checks">
				{#each CHORD_QUALITIES as quality (quality)}
					<Checkbox
						label={chordQualityLabel(quality)}
						checked={settings.qualities.includes(quality)}
						onValueChange={(on) => change({ qualities: toggled(settings.qualities, quality, on) })}
					/>
				{/each}
			</div>
		</CheckboxGroup>
	{:else}
		<Checkbox
			label="Use seventh chords"
			checked={settings.sevenths}
			onValueChange={(sevenths) => change({ sevenths })}
		/>
	{/if}
	<ChoiceGroup
		id="chord-set-length"
		label="Questions in a set"
		options={SET_LENGTHS}
		value={settings.setLength}
		onchange={(setLength) => change({ setLength })}
	/>
</SettingsDrawer>

<style>
	.stage {
		min-height: 420px;
		display: grid;
	}
	.answer {
		padding: 24px 28px;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 24px 56px;
	}
	.words {
		flex: 1 1 320px;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.frame {
		container-type: inline-size;
	}
	/* The columns follow the number of answers, so no width leaves one alone on its own row. */
	.choices {
		padding: 13px 10px 8px;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}
	.choices > :global(:last-child:nth-child(odd)) {
		grid-column: 1 / -1;
	}
	@container (min-width: 700px) {
		.choices {
			grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
		}
		.choices > :global(:last-child:nth-child(odd)) {
			grid-column: auto;
		}
	}
	.checks {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}
	.checks.one {
		grid-template-columns: minmax(0, 1fr);
	}
	@media (max-width: 860px) {
		.stage {
			min-height: 372px;
		}
		.answer {
			padding: 20px;
		}
		.choices {
			padding: 5px 0 0;
		}
	}
</style>
