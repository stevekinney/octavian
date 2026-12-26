<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import {
		DEFAULT_EAR_SETTINGS,
		EAR_OCTAVES,
		EAR_SETTINGS_KEY,
		cleanNotes,
		drawNote,
		earSummary,
		isEarSettings,
		mixedUpNotes,
		stepsBetween,
		type EarSettings
	} from '../ear-training.ts';
	import {
		DrillSession,
		focusPitchClasses,
		groupMixUps,
		randomFrom,
		saveAnswer,
		saveSet,
		timesLabel
	} from '../learning/drills/index.ts';
	import { formatPitch, keyById, pitchToMidi, spokenName, type Pitch } from '../music.ts';
	import { loadJSON, localStorageOrNull, saveJSON } from '../persistence.ts';
	import {
		SET_LENGTHS,
		countOf,
		distanceLabel,
		isPageShortcut,
		noteForKey,
		octavesLabel
	} from '../practice-scope.ts';
	import { SoundPlayer } from '../sound-player.svelte.ts';
	import Button from '@lostgradient/cinder/button';
	import AdvanceTimer from './advance-timer.svelte';
	import BarMarker from './bar-marker.svelte';
	import BarPicture, { barPosition } from './bar-picture.svelte';
	import ChoiceGroup from './choice-group.svelte';
	import ChoicesGroup from './choices-group.svelte';
	import DrillToolbar from './drill-toolbar.svelte';
	import DrillVerdict from './drill-verdict.svelte';
	import HeardSound from './heard-sound.svelte';
	import ListeningStage from './listening-stage.svelte';
	import NextButton from './next-button.svelte';
	import PianoKeyboard from './piano-keyboard.svelte';
	import ScaleFields from './scale-fields.svelte';
	import SetReview from './set-review.svelte';
	import SetScore from './set-score.svelte';
	import SettingsDrawer from './settings-drawer.svelte';

	interface Props {
		seed: string | null;
		focus: readonly string[];
	}
	let { seed, focus }: Props = $props();

	const ADVANCE_AFTER = 1200;
	const STEP = 300;
	/** Heights of the guess and the note in the picture, in percent. */
	const GUESS_HEIGHT = 62;
	const NOTE_HEIGHT = 38;

	const random = untrack(() => randomFrom(seed));
	const focusNotes = untrack(() => focusPitchClasses(focus));
	const sound = new SoundPlayer();

	let settings = $state.raw<EarSettings>(DEFAULT_EAR_SETTINGS);
	/** The notes to go back to while only the mixed-up ones are practiced. */
	let usualNotes = $state.raw<readonly number[] | null>(null);
	let ready = $state(false);
	let settingsOpen = $state(false);
	let rings = $state(0);
	let walk = $state.raw<{ note: number; index: number } | null>(null);
	let walkTimer: ReturnType<typeof setInterval> | undefined;
	let settingsButton = $state<HTMLButtonElement | null>(null);
	let playButton = $state<HTMLButtonElement | null>(null);

	const session = new DrillSession<Pitch, number>({
		draw: () => drawNote(settings, random),
		isCorrect: (question, answer) => question.pc === answer,
		setLength: () => settings.setLength,
		advanceAfter: ADVANCE_AFTER,
		onask: hear,
		onanswer: ({ question, answer, correct }, responseTime) =>
			saveAnswer('ear-training', {
				at: Date.now(),
				responseTime,
				subject: String(question.pc),
				answer: String(answer),
				correct,
				subjectNotes: [pitchToMidi(question)],
				answerNotes: [pitchToMidi({ ...question, pc: answer })]
			}),
		onfinish: (answers) => {
			stopWalking();
			if (answers.length === 0) return;
			saveSet({
				at: Date.now(),
				drill: 'ear-training',
				summary,
				right: answers.filter((entry) => entry.correct).length,
				total: answers.length
			});
			const clean = cleanNotes(answers);
			if (clean.length)
				sound.play({ instrument: 'mallet', notes: clean.map((note) => [60 + note]), step: 0.08 });
			else sound.stop();
		}
	});

	const spelling = $derived(keyById(settings.keyId).spelling);
	const summary = $derived(earSummary(settings, usualNotes !== null));
	const empty = $derived(settings.notes.length === 0 || settings.octaves.length === 0);
	const listening = $derived(session.phase === 'idle' || session.phase === 'ask');
	const answered = $derived(session.phase === 'right' || session.phase === 'missed');
	const question = $derived(session.question);
	const guessed = $derived<Pitch | null>(
		question && session.answer !== null ? { ...question, pc: session.answer } : null
	);
	const distance = $derived(question && guessed ? guessed.pc - question.pc : 0);
	// A note already asked stays playable when the settings drop it.
	const available = $derived(
		question && session.phase === 'ask' && !settings.notes.includes(question.pc)
			? [...settings.notes, question.pc]
			: settings.notes
	);
	const prompt = $derived(
		sound.message ||
			(empty
				? 'Choose at least one note and one octave'
				: session.phase === 'ask'
					? 'Which note is it?'
					: 'Press Start to begin')
	);
	const hint = $derived(
		session.phase === 'missed'
			? sound.message || 'Press any key to hear it. Nothing you play now is scored.'
			: ''
	);
	const settingsNote = $derived(
		empty
			? 'Choose at least one note and one octave.'
			: session.phase === 'ask' || answered
				? 'Changes start next question'
				: `${countOf(settings.notes.length, 'note')} in ${octavesLabel(settings.octaves)}`
	);
	const announcement = $derived.by(() => {
		if (!question || !guessed) return '';
		if (session.phase === 'right') return `Correct, ${spoken(question)}.`;
		if (session.phase === 'missed')
			return `Not quite. The note is ${spoken(question)}. You guessed ${spoken(guessed)}, ${distanceLabel(question.pc, guessed.pc)}.`;
		return '';
	});
	const mixUps = $derived(
		groupMixUps(
			session.answers.filter((entry) => !entry.correct),
			(entry) => `${entry.question.pc}-${entry.answer}`
		)
	);
	const cleared = $derived(session.phase === 'done' ? cleanNotes(session.answers) : []);
	const review = $derived(session.phase === 'done' ? mixedUpNotes(session.answers) : []);

	onMount(() => {
		settings = loadJSON(
			localStorageOrNull(),
			EAR_SETTINGS_KEY,
			DEFAULT_EAR_SETTINGS,
			isEarSettings
		);
		if (focusNotes.length) practiceOnly(focusNotes);
		ready = true;
		return () => {
			session.dispose();
			stopWalking();
			sound.stop();
		};
	});

	// Focus goes to the play button only when the button that had it is gone.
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

	function spoken(pitch: Pitch): string {
		return spokenName(formatPitch(pitch, spelling));
	}
	function playPitches(...pitches: Pitch[]) {
		stopWalking();
		sound.play({ instrument: 'mallet', notes: pitches.map((pitch) => [pitchToMidi(pitch)]) });
	}
	function hear(pitch: Pitch) {
		rings += 1;
		playPitches(pitch);
	}
	function press(pitchClass: number) {
		if (session.phase === 'missed' && question) playPitches({ ...question, pc: pitchClass });
		else session.guess(pitchClass);
	}
	function stopWalking() {
		clearInterval(walkTimer);
		walk = null;
	}
	/** The distance stays whole on its own line. */
	const guessCaption = $derived(
		question && guessed
			? `your guess, ${distanceLabel(question.pc, guessed.pc).replaceAll(' ', '\u00a0')}`
			: ''
	);
	/** Step from the guess to the note, one semitone at a time. */
	function hearSteps() {
		if (!question || !guessed) return;
		const steps = stepsBetween(guessed.pc, question.pc);
		const octave = question.octave;
		playPitches();
		sound.play({
			instrument: 'mallet',
			notes: steps.map((pc) => [pitchToMidi({ pc, octave })]),
			step: STEP / 1000
		});
		walk = { note: steps[0]!, index: 0 };
		let index = 0;
		walkTimer = setInterval(() => {
			index += 1;
			if (index >= steps.length) stopWalking();
			else walk = { note: steps[index]!, index };
		}, STEP);
	}
	function change(next: Partial<EarSettings>) {
		settings = { ...settings, ...next };
		// Changing the notes makes them a choice again rather than a list of misses.
		if (next.notes) usualNotes = null;
		if (usualNotes === null) saveJSON(localStorageOrNull(), EAR_SETTINGS_KEY, settings);
	}
	/** Narrow to a few notes for now. This is not saved, so the usual settings come back later. */
	function practiceOnly(notes: number[]) {
		usualNotes ??= settings.notes;
		settings = { ...settings, notes };
	}
	async function restart() {
		session.start();
		await tick();
		playButton?.focus({ preventScroll: true });
	}
	async function backToUsual() {
		if (usualNotes) change({ notes: [...usualNotes] });
		if (session.phase !== 'idle' || session.answers.length > 0) return restart();
		await tick();
		playButton?.focus({ preventScroll: true });
	}
	function handleKeydown(event: KeyboardEvent) {
		if (settingsOpen || !isPageShortcut(event)) return;
		const note = noteForKey(event);
		if (note !== null) {
			if (session.phase === 'missed' || available.includes(note)) press(note);
		} else if (event.key.toLowerCase() === 'r' && question && session.phase !== 'done') {
			hear(question);
		}
	}
	/** With a list of misses to read, the score stays short and the picture is left out. */
	const pictured = $derived(cleared.length > 0 && mixUps.length === 0);
</script>

<svelte:window onkeydown={handleKeydown} />

<main class="page drill">
	<h1 class="cinder-sr-only">Ear training</h1>
	<DrillToolbar
		{summary}
		{session}
		setLength={settings.setLength}
		bind:settingsButton
		onopen={() => (settingsOpen = true)}
		onrestart={restart}
		back={usualNotes && { to: 'usual notes', onclick: backToUsual }}
	/>
	<p class="cinder-sr-only" role="status">{announcement}</p>

	<section class="card" aria-label="Question">
		<div class="screen stage">
			{#if listening}
				<ListeningStage
					{prompt}
					problem={empty || sound.message !== ''}
					asking={session.phase === 'ask'}
					playLabel={session.phase === 'ask' ? 'Play the note again' : 'Start'}
					disabled={!ready || empty}
					{rings}
					bind:playButton
					onplay={() => (session.phase === 'ask' && question ? hear(question) : session.start())}
				/>
			{:else if answered && question && guessed}
				{const correct = $derived(session.phase === 'right')}
				<div class="answer">
					<div class="words">
						<DrillVerdict {correct} />
						<div class="pair">
							<HeardSound
								name={formatPitch(question, spelling)}
								caption="the answer"
								tone="note"
								playLabel={correct ? 'Play the note again' : 'Play the right note'}
								onplay={() => playPitches(question)}
							/>
							{#if !correct}
								<HeardSound
									name={formatPitch(guessed, spelling)}
									caption={guessCaption}
									tone="guess"
									playLabel="Play your guess"
									onplay={() => playPitches(guessed)}
								/>
							{/if}
						</div>
						{#if !correct}
							<div class="actions">
								<NextButton
									label={session.isLastAnswer ? 'See your set' : 'Next note'}
									onclick={() => session.next()}
								/>
								{#if Math.abs(distance) > 1}
									<Button variant="secondary" size="lg" class="squash" onclick={hearSteps}>
										Hear the steps
									</Button>
								{/if}
							</div>
						{/if}
					</div>
					<BarPicture>
						{#if correct}
							<BarMarker pitchClass={question.pc} y={50} />
						{:else}
							<BarMarker pitchClass={guessed.pc} y={GUESS_HEIGHT} kind="guess" />
							<BarMarker pitchClass={question.pc} y={NOTE_HEIGHT} delay={0.28} />
							{#if walk}
								<span
									class="walker"
									aria-hidden="true"
									style:left={barPosition(walk.note)}
									style:top={`${GUESS_HEIGHT - ((GUESS_HEIGHT - NOTE_HEIGHT) * walk.index) / Math.max(1, Math.abs(distance))}%`}
								>
									<span
										class={{
											odd: walk.index % 2 === 1,
											even: walk.index > 0 && walk.index % 2 === 0
										}}
									></span>
								</span>
							{/if}
						{/if}
					</BarPicture>
				</div>
				{#if correct}<AdvanceTimer milliseconds={ADVANCE_AFTER} />{/if}
			{:else}
				<div class="answer">
					<SetScore
						heading="Set finished"
						right={session.rightCount}
						total={session.answers.length}
						note={mixUps.length ? '' : 'No misses in this set.'}
						pictureNote={pictured ? 'Each coral dot is a note you got right every time.' : ''}
					/>
					{#if pictured}
						<BarPicture>
							{#each cleared as note, index (note)}
								<BarMarker pitchClass={note} y={50} size={20} delay={0.1 + index * 0.08} />
							{/each}
						</BarPicture>
					{/if}
				</div>
			{/if}
		</div>

		{#if session.phase === 'done'}
			<SetReview
				rows={mixUps.map(({ entry, count }) => {
					const heard = { ...entry.question, pc: entry.answer };
					return {
						id: `${entry.question.pc}-${entry.answer}`,
						asked: formatPitch(entry.question, spelling),
						answered: formatPitch(heard, spelling),
						times: timesLabel(count),
						play: () => playPitches(entry.question, heard)
					};
				})}
				practiceLabel="Practice these notes"
				onpractice={() => {
					practiceOnly(review);
					session.start();
				}}
				onagain={() => session.start()}
			/>
		{:else}
			<PianoKeyboard
				{spelling}
				{available}
				comparing={session.phase === 'missed'}
				disabled={session.phase === 'idle' || session.phase === 'right'}
				right={answered && question ? question.pc : null}
				wrong={session.phase === 'missed' ? session.answer : null}
				step={walk?.note ?? null}
				onpress={press}
			/>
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
	<ScaleFields
		id="ear-key"
		keyId={settings.keyId}
		notes={settings.notes}
		onchange={(next) => change(next)}
	/>
	<ChoicesGroup
		id="ear-octaves"
		label="Octaves"
		options={EAR_OCTAVES.map((octave) => ({ value: octave, label: String(octave) }))}
		values={settings.octaves}
		onchange={(octaves) => change({ octaves })}
	/>
	<ChoiceGroup
		id="ear-set-length"
		wide
		label="Questions in a set"
		options={SET_LENGTHS}
		value={settings.setLength}
		onchange={(setLength) => change({ setLength })}
	/>
</SettingsDrawer>

<style>
	.stage {
		height: 420px;
	}
	.answer {
		height: 100%;
		padding: 24px 28px;
		display: flex;
		gap: 24px;
	}
	.words {
		flex: 1 1 0;
		min-width: 0;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 18px;
	}
	.pair {
		display: flex;
		flex-direction: column;
		gap: 18px;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: 6px;
	}
	.walker {
		position: absolute;
		width: 20px;
		height: 20px;
		margin: -10px 0 0 -10px;
	}
	.walker span {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		background: #ffffff;
		box-shadow: 0 0 0 4px var(--black);
	}
	@media (max-width: 860px), (max-height: 560px) and (orientation: landscape) {
		.stage {
			height: 372px;
		}
		.answer {
			padding: 20px;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.walker {
			transition:
				left 0.22s ease-in-out,
				top 0.22s ease-in-out;
		}
		.walker .odd {
			animation: hop-odd 0.24s;
		}
		.walker .even {
			animation: hop-even 0.24s;
		}
	}
	@keyframes hop-odd {
		50% {
			translate: 0 -26px;
		}
	}
	@keyframes hop-even {
		50% {
			translate: 0 -26px;
		}
	}
	@media (max-width: 640px) and (orientation: portrait),
		(max-height: 560px) and (orientation: landscape) {
		.stage {
			--inset: 16px;
			flex: 3 1 200px !important;
			height: auto;
			display: grid;
		}
		.answer {
			height: auto;
			padding: 12px 16px;
		}
		.words {
			gap: 12px;
		}
		/* The note and the guess side by side, which is also how they are compared. */
		.pair {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 12px;
		}
		.pair > :global(*) {
			--name-size: 44px !important;
		}
		/* Whatever moves the drill on stays at the bottom, by the thumb. */
		.words:has(.actions) > :global(:first-child),
		.actions {
			margin-top: auto;
		}
	}
	/* Each button under the sound above it. */
	@media (max-width: 640px) and (orientation: portrait) {
		.actions:has(> :global(:nth-child(2))) {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 12px;
		}
		.actions > :global(.cinder-button) {
			padding-inline: 4px !important;
			white-space: nowrap;
		}
	}
	/* On the smallest phones slightly smaller words keep both columns to one width. */
	@media (max-width: 350px) and (orientation: portrait) {
		.actions > :global(.cinder-button) {
			font-size: 0.875rem;
		}
		.pair :global(.caption) {
			font-size: 0.8125rem;
		}
	}
	@media (max-height: 560px) and (orientation: landscape) {
		.stage {
			flex: 1 1 0 !important;
		}
		.answer {
			padding-block: 8px 14px;
		}
		/* Each button under the sound above it. */
		.actions:has(> :global(:nth-child(2))) {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 12px;
		}
		.words {
			gap: 8px;
		}
	}
	/* Half of a small phone held sideways still holds "G♯4" and "11 semitones lower". */
	@media (max-width: 760px) and (max-height: 560px) and (orientation: landscape) {
		.actions > :global(.cinder-button) {
			padding-inline: 4px !important;
			font-size: 0.8125rem;
			white-space: nowrap;
		}
		.pair > :global(*) {
			--name-size: 36px !important;
			column-gap: 8px !important;
		}
		.pair :global(.caption) {
			font-size: 0.8125rem;
		}
	}
	@media (max-width: 680px) and (max-height: 560px) and (orientation: landscape) {
		.pair,
		.actions:has(> :global(:nth-child(2))) {
			gap: 8px;
		}
	}
</style>
