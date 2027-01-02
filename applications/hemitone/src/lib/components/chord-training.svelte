<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import Select from '@lostgradient/cinder/select';
	import {
		answerLabel,
		chordColumns,
		chordFullName,
		chordKindName,
		chordMidi,
		chordOptions,
		chordSummary,
		chordSymbol,
		compareChords,
		printedName,
		soundsTheSame,
		type ChordSettings
	} from '../chord-comparison.ts';
	import {
		CHORD_QUALITIES,
		CHORD_ROOTS,
		CHORD_TYPES,
		chordQualityLabel,
		supportedInversions,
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
	import { uprightPhone } from '../phone-layout.svelte.ts';
	import { SoundPlayer } from '../sound-player.svelte.ts';
	import AdvanceTimer from './advance-timer.svelte';
	import AnswerButton from './answer-button.svelte';
	import BarMarker from './bar-marker.svelte';
	import BarPicture from './bar-picture.svelte';
	import ChoiceGroup from './choice-group.svelte';
	import ChoicesGroup from './choices-group.svelte';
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
		roots: [0],
		keyId: 'C',
		octaves: [4],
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
			if (options.length === 0) return null;
			const octave = settings.octaves.length > 1 ? pickOne(settings.octaves, random) : null;
			const answers =
				octave !== null && octave !== settings.octaves[0]
					? chordOptions(settings, only, octave)
					: options;
			const chord = pickOne(answers, random);
			return chord ? { chord, options: answers } : null;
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
	const emptyMessage = $derived(
		settings.mode === 'fixed' && settings.roots.length === 0
			? 'Choose at least one root note'
			: settings.octaves.length === 0
				? 'Choose at least one octave'
				: 'Choose chord types and qualities that overlap'
	);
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
			(session.phase === 'ask'
				? 'Which chord is it?'
				: empty
					? emptyMessage
					: 'Press Start to begin')
	);
	const hint = $derived(
		session.phase === 'missed'
			? sound.message || 'Press any answer to hear it. Nothing you play now is scored.'
			: ''
	);
	const settingsNote = $derived(
		empty
			? `${emptyMessage}.`
			: session.phase === 'ask' || answered
				? 'Changes start next question'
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
		// Set length and voicing still apply to a set of missed chords.
		if (!('setLength' in next || 'octaves' in next || 'inversion' in next)) only = null;
		const last = inversions.at(-1)!.value;
		if (options.length > 0 && settings.inversion > last)
			settings = { ...settings, inversion: last };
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

<main class="page drill">
	<h1 class="cinder-sr-only">Chord training</h1>
	<DrillToolbar
		{summary}
		{session}
		setLength={settings.setLength}
		bind:settingsButton
		onopen={() => (settingsOpen = true)}
		onrestart={restart}
		back={only && { to: 'usual chords', onclick: backToUsual }}
	/>
	<p class="cinder-sr-only" role="status">{announcement}</p>

	<section class="card" aria-label="Question">
		<div class={['screen stage', { listening }]}>
			{#if listening}
				<ListeningStage
					{prompt}
					problem={(session.phase === 'idle' && empty) || sound.message !== ''}
					asking={session.phase === 'ask'}
					playLabel={session.phase === 'ask' ? 'Play the chord again' : 'Start'}
					disabled={!ready || (session.phase === 'idle' && empty)}
					{rings}
					chord
					bind:playButton
					onplay={() => (session.phase === 'ask' && asked ? hear(asked.chord) : session.start())}
				/>
			{:else if answered && asked && guess}
				<div class="answer">
					<div class="words">
						<DrillVerdict correct={session.phase === 'right'} />
						<div class="pair">
							<HeardSound
								name={chordSymbol(asked.chord)}
								caption={`the answer, ${chordKindName(asked.chord)}`}
								tone="note"
								size={72}
								playLabel={`Play ${spokenName(chordFullName(asked.chord))}`}
								onplay={() => play(asked.chord)}
							/>
							{#if session.phase === 'missed'}
								<HeardSound
									name={chordSymbol(guess)}
									caption={`your guess, ${chordKindName(guess)}`}
									tone="guess"
									size={72}
									playLabel={`Play ${spokenName(chordFullName(guess))}`}
									onplay={() => play(guess)}
								/>
							{/if}
						</div>
						{#if session.phase === 'missed'}
							<div class="actions">
								<NextButton
									label={session.isLastAnswer ? 'See your set' : 'Next chord'}
									onclick={() => session.next()}
								/>
							</div>
						{/if}
					</div>
					{#if comparison || uprightPhone.current}
						<ChordComparison
							{...comparison ?? { columns: chordColumns(asked.chord) }}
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
						note={mixUps.length ? '' : 'No misses in this set.'}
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
				practiceLabel="Practice these chords"
				onpractice={() => {
					only = review;
					session.start();
				}}
				onagain={() => session.start()}
			/>
		{:else}
			<div class={['frame', { missed: session.phase === 'missed' }]}>
				<div
					class={['choices', { few: shownOptions.length <= 8 }]}
					role="group"
					aria-label="Choose the chord"
					style:--columns={evenColumns(shownOptions.length, 4)}
					style:--phone-columns={shownOptions.length > 8 ? 3 : 2}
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
			{ value: 'fixed', label: 'Root notes' },
			{ value: 'diatonic', label: 'One key' }
		]}
		value={settings.mode}
		onchange={(mode) => change({ mode })}
	/>
	{#if settings.mode === 'fixed'}
		<ChoicesGroup
			id="chord-roots"
			label="Roots to practice"
			columns={4}
			options={CHORD_ROOTS.map((root) => ({ value: root.pc, label: printedName(root.name) }))}
			values={settings.roots}
			onchange={(roots) => change({ roots })}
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
	<ChoicesGroup
		id="chord-octaves"
		label="Octaves"
		options={[3, 4, 5].map((octave) => ({ value: octave, label: String(octave) }))}
		values={settings.octaves}
		onchange={(octaves) => change({ octaves })}
	/>
	<ChoiceGroup
		id="chord-inversion"
		label="Inversion"
		wide
		options={inversions}
		value={settings.inversion}
		onchange={(inversion) => change({ inversion })}
	/>
	{#if settings.mode === 'fixed'}
		<ChoicesGroup
			id="chord-types"
			label="Chord types"
			columns={2}
			options={CHORD_TYPES}
			values={settings.types}
			onchange={(types) => change({ types })}
		/>
		<ChoicesGroup
			id="chord-qualities"
			label="Chord qualities"
			columns={2}
			options={CHORD_QUALITIES.map((quality) => ({
				value: quality,
				label: chordQualityLabel(quality)
			}))}
			values={settings.qualities}
			onchange={(qualities) => change({ qualities })}
		/>
	{:else}
		<ChoiceGroup
			id="chord-sevenths"
			label="Chords"
			options={[
				{ value: 'triads', label: 'Triads' },
				{ value: 'sevenths', label: 'Sevenths' }
			]}
			value={settings.sevenths ? 'sevenths' : 'triads'}
			onchange={(size) => change({ sevenths: size === 'sevenths' })}
		/>
	{/if}
	<ChoiceGroup
		id="chord-set-length"
		wide={settings.mode === 'fixed'}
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
	.pair {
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
	@media (max-width: 860px), (max-height: 560px) and (orientation: landscape) {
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
	@media (max-width: 640px) and (orientation: portrait),
		(max-height: 560px) and (orientation: landscape) {
		.stage {
			--inset: 16px;
			flex: 1 1 170px !important;
			min-height: 0;
		}
		/* Too much to compare makes the page longer. It is never cut off. */
		.stage:has(.answer) {
			min-height: min-content;
		}
		.answer {
			padding: 10px 16px;
			align-content: center;
			gap: 14px 32px;
		}
		/* The verdict and the way on share a line, and the two chords sit side by side. */
		.words {
			flex: 1 1 280px;
			display: grid;
			grid-template-columns: 1fr auto;
			align-items: center;
			gap: 12px;
		}
		.pair {
			grid-area: 2 / 1 / auto / -1;
			display: grid;
			/* Further apart than a name and its caption, as far as the height allows. */
			gap: clamp(8px, calc((100svh - 500px) / 8), 20px);
		}
		/* The answer above the guess, each with its caption on one line under the name. */
		.pair > :global(.heard) {
			flex-wrap: nowrap;
			gap: 10px;
		}
		.pair :global(.words) {
			display: block;
			flex: 1;
		}
		.pair :global(.caption) {
			margin: 0;
			font-size: 0.875rem;
			line-height: 1.25;
			text-wrap: balance;
		}
		.pair > :global(*) {
			--name-size: 24px !important;
		}
		/* After a miss the comparison takes the room the answers had. */
		.frame.missed {
			display: none;
		}
		.choices {
			padding: 0;
			grid-template-columns: repeat(var(--phone-columns), minmax(0, 1fr));
			gap: 6px;
		}
		.choices:not(.few) > :global(:last-child) {
			grid-column: auto;
		}
		/* More answers than a phone can hold scroll by themselves, and the play button stays put. */
		.choices {
			max-height: calc(100svh - 312px);
			overflow-y: auto;
		}
		.choices > :global(*) {
			min-height: 48px;
			padding: 4px 6px !important;
			font-size: 0.9375rem;
			line-height: 1.2;
		}
		@container (width < 10rem) {
			.choices {
				grid-template-columns: minmax(0, 1fr);
			}
		}
	}
	@media (max-height: 560px) and (orientation: landscape) {
		.stage {
			--inset: 14px;
			flex: 1 1 0 !important;
		}
		.words,
		.answer > :global(.comparison) {
			flex: 1 1 0;
		}
		.answer {
			flex-wrap: nowrap;
			align-content: center;
			gap: 24px;
			/* The same space all round, where the screen is tall enough for it. */
			padding: clamp(8px, calc((100svh - 307px) / 2), 14px) 14px;
		}
		.choices {
			height: 100%;
			max-height: calc(100svh - 134px);
			grid-auto-rows: minmax(44px, 1fr);
		}
		.choices > :global(*) {
			min-height: 44px;
		}
	}
	/* On the smallest phones a long name such as "CmMaj7" still fits beside its button. */
	@media (max-width: 350px) and (orientation: portrait),
		(max-width: 760px) and (max-height: 560px) and (orientation: landscape) {
		.pair > :global(*) {
			--name-size: 22px !important;
			gap: 0 10px !important;
		}
		.words,
		.pair {
			gap: 8px;
		}
		.pair :global(.caption) {
			font-size: 0.8125rem;
		}
	}
	@media (max-width: 350px) and (orientation: portrait) {
		.answer {
			padding: 6px 12px 12px;
			row-gap: 8px;
		}
	}
	/* Whatever moves the drill on stays at the bottom, by the thumb. */
	@media (max-width: 640px) and (orientation: portrait) {
		.answer:has(:global(.comparison)) {
			padding-bottom: 16px;
			flex-flow: column nowrap;
			align-items: stretch;
		}
		.answer:has(:global(.comparison)) .words {
			display: contents;
		}
		.answer > :global(.comparison) {
			flex: none;
			order: 1;
		}
		.answer:has(:global(.comparison)) .actions {
			order: 2;
			margin-top: auto;
			display: flex;
		}
		.answer:has(:global(.comparison)) .words > :global(:first-child) {
			margin-top: auto;
		}
	}
	@media (max-height: 560px) and (orientation: landscape) {
		.answer:has(:global(.comparison)) {
			align-items: stretch;
		}
		.answer:has(:global(.comparison)) .words {
			display: flex;
			align-items: stretch;
			gap: 6px;
		}
		/* Smaller to look at, and as large to press. */
		.answer:has(:global(.comparison)) .pair :global(.play) {
			--size: 38px !important;
		}
		.answer:has(:global(.comparison)) .pair :global(.play)::after {
			content: '';
			position: absolute;
			inset: -3px;
		}
		.answer:has(:global(.comparison)) .pair {
			gap: 10px;
		}
		.answer:has(:global(.comparison)) .actions {
			margin-top: auto;
			display: flex;
		}
	}
	/* Half of a phone 640 wide still holds "your guess, augmented major seventh" on one line. */
	@media (max-width: 680px) and (max-height: 560px) and (orientation: landscape) {
		.answer {
			gap: 16px;
		}
		.pair :global(.caption) {
			font-size: 0.75rem;
		}
	}
</style>
