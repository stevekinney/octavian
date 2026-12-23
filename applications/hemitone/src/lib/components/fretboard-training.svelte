<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import type { FretCount, FretPosition } from '../fretboard.ts';
	import { notationKey, pickPosition, tuningClef, tuningSpelling } from '../fretboard.ts';
	import {
		EXERCISES,
		allOrSome,
		chosenStrings,
		fretboardSummary,
		fretsLabel,
		guessedPosition,
		neckOctaves,
		positionsInRange,
		targetName,
		withNeck,
		type Exercise,
		type FretQuestion,
		type FretboardSettings
	} from '../fretboard-training.ts';
	import {
		DrillSession,
		focusPitchClasses,
		groupMixUps,
		randomFrom,
		saveAnswer,
		saveSet,
		timesLabel
	} from '../learning/drills/index.ts';
	import { keyById, midiLabel, spokenName } from '../music.ts';
	import {
		ALL_NOTES,
		SET_LENGTHS,
		countOf,
		distanceLabel,
		isPageShortcut,
		noteForKey
	} from '../practice-scope.ts';
	import { STRUM_STEP } from '../audio.ts';
	import { SavedTunings } from '../saved-tunings.svelte.ts';
	import { SoundPlayer } from '../sound-player.svelte.ts';
	import AdvanceTimer from './advance-timer.svelte';
	import ChoiceGroup from './choice-group.svelte';
	import ChoicesGroup from './choices-group.svelte';
	import DrillToolbar from './drill-toolbar.svelte';
	import DrillVerdict from './drill-verdict.svelte';
	import Fretboard, { type FretMark } from './fretboard.svelte';
	import HeardSound from './heard-sound.svelte';
	import MusicNotation from './music-notation.svelte';
	import NeckRange from './neck-range.svelte';
	import NextButton from './next-button.svelte';
	import NotePad from './note-pad.svelte';
	import ScaleFields from './scale-fields.svelte';
	import SetReview from './set-review.svelte';
	import SetScore from './set-score.svelte';
	import SettingsDrawer from './settings-drawer.svelte';
	import TuningSettings from './tuning-settings.svelte';

	interface Props {
		exercise: Exercise;
		seed: string | null;
		focus: readonly string[];
		/** Kept by the page, so changing the exercise keeps the neck. */
		settings: FretboardSettings;
		/** The notes to go back to while only the mixed-up ones are practiced. */
		usualNotes: FretboardSettings['notes'] | null;
	}
	let { exercise, seed, focus, settings = $bindable(), usualNotes = $bindable() }: Props = $props();

	const ADVANCE_AFTER = 1600;
	const random = untrack(() => randomFrom(seed));
	const sound = new SoundPlayer();
	const saved = new SavedTunings();

	let mounted = $state(false);
	let settingsOpen = $state(false);
	let rangeMessage = $state('');
	let settingsButton = $state<HTMLButtonElement | null>(null);
	let cardElement = $state<HTMLElement>();

	const session = new DrillSession<FretQuestion, FretPosition>({
		draw: () => {
			const position = pickPosition(positionsInRange(settings), random);
			return position ? { position, settings } : null;
		},
		isCorrect: ({ position }, answer) => position.midi % 12 === answer.midi % 12,
		setLength: () => settings.setLength,
		advanceAfter: ADVANCE_AFTER,
		onask: () => {
			rangeMessage = '';
			sound.stop();
		},
		onanswer: ({ question, answer, correct }, responseTime) => {
			// A place found by hand sounds like itself, even when the question drew another one.
			play(correct ? answer.midi : question.position.midi);
			saveAnswer('fretboard', {
				at: Date.now(),
				responseTime,
				subject: String(question.position.midi % 12),
				answer: String(answer.midi % 12),
				correct,
				subjectNotes: [question.position.midi],
				answerNotes: [answer.midi]
			});
		},
		onfinish: (answers) => {
			sound.stop();
			if (answers.length === 0) return;
			saveSet({
				at: Date.now(),
				drill: 'fretboard',
				summary: `${EXERCISES.find((entry) => entry.id === exercise)!.label}, ${summary}`,
				right: answers.filter((entry) => entry.correct).length,
				total: answers.length
			});
		}
	});

	const question = $derived(session.question);
	const guess = $derived(session.answer);
	const asking = $derived(session.phase === 'ask');
	const missed = $derived(session.phase === 'missed');
	const answered = $derived(session.phase === 'right' || missed);
	/** What the neck shows: the question's own settings, or the current ones between sets. */
	const shown = $derived(session.phase === 'idle' || !question ? settings : question.settings);
	const key = $derived(keyById(shown.keyId));
	const spelling = $derived(key.spelling === 'flat' ? 'flat' : 'sharp');
	const summary = $derived(fretboardSummary(settings, usualNotes !== null, saved.items));
	const places = $derived(
		question ? positionsInRange(question.settings, [question.position.midi % 12]) : []
	);
	const empty = $derived(positionsInRange(settings).length === 0);
	const marks = $derived.by<FretMark[]>(() => {
		if (!question || session.phase === 'idle') return [];
		const guessMark: FretMark[] = missed && guess ? [{ ...guess, kind: 'guess' }] : [];
		if (exercise === 'name') return [{ ...question.position, kind: 'note' }, ...guessMark];
		return answered
			? [...places.map((place): FretMark => ({ ...place, kind: 'place' })), ...guessMark]
			: [];
	});
	const emptyMessage = $derived(
		settings.notes.length === 0
			? 'Choose at least one note.'
			: settings.strings?.length === 0
				? 'Choose at least one string.'
				: 'No notes match these settings.'
	);
	const hint = $derived(
		sound.message ||
			(session.phase === 'done' || !question
				? ''
				: missed && exercise === 'name'
					? 'Press any answer or any fret to hear it. Nothing you play now is scored.'
					: missed
						? `Every ${targetName(question.position.midi, key)} in your range is marked after you answer. Press any fret to hear it.`
						: exercise === 'name'
							? ''
							: 'Dimmed frets are outside the range you chose. Any octave of the note is right.')
	);
	const announcement = $derived.by(() => {
		if (!question || !guess || !answered) return '';
		const name = spokenName(midiLabel(question.position.midi, spelling));
		return missed
			? `Not quite. The note is ${name}, ${placeOf(question.position)}. Your guess was ${spokenName(midiLabel(guess.midi, spelling))}, ${placeOf(guess)}.`
			: `Correct, ${name}.`;
	});
	const misses = $derived(session.answers.filter((entry) => !entry.correct));
	const mixUps = $derived(
		groupMixUps(misses, (entry) => `${entry.question.position.midi % 12}-${entry.answer.midi % 12}`)
	);
	const review = $derived(
		[
			...new Set(
				misses.flatMap((entry) => [entry.question.position.midi % 12, entry.answer.midi % 12])
			)
		].toSorted((a, b) => a - b)
	);
	const octaves = $derived(neckOctaves(settings));

	onMount(() => {
		const notes = focusPitchClasses(focus);
		if (notes.length) practiceOnly(notes);
		saved.load();
		mounted = true;
		session.start();
		return () => {
			session.dispose();
			sound.stop();
		};
	});

	let wasOpen = false;
	$effect(() => {
		if (settingsOpen === wasOpen) return;
		wasOpen = settingsOpen;
		untrack(() => {
			if (settingsOpen) session.hold();
			else {
				session.release();
				// The last settings left nothing to ask, so there is no question to go on from.
				if (session.phase === 'idle') session.next();
			}
		});
	});

	function play(...notes: number[]) {
		sound.play({ instrument: 'string', notes: notes.map((note) => [note]) });
	}
	function placeOf(position: FretPosition): string {
		return `${stringName(position.stringIndex)}, fret ${position.fret}`;
	}
	function stringName(stringIndex: number): string {
		// The letter is enough unless another string shares it, as the two E strings do.
		const pitch = shown.tuning[stringIndex]!;
		const shared = shown.tuning.filter((open) => open % 12 === pitch % 12).length > 1;
		const name = midiLabel(pitch, tuningSpelling(shown.tuning));
		return `${shared ? name : name.replace(/-?\d+$/, '')} string`;
	}
	function pressFret(position: FretPosition) {
		if (missed) return play(position.midi);
		if (!asking || !question) return;
		// Any note in range may be guessed, so refusing one says only that it is out of range.
		const inRange = positionsInRange(question.settings, ALL_NOTES).some(
			(entry) => entry.stringIndex === position.stringIndex && entry.fret === position.fret
		);
		if (inRange) session.guess(position);
		else rangeMessage = 'That is outside the range you chose.';
	}
	function pressName(pitchClass: number) {
		if (!question) return;
		const position = guessedPosition(question, pitchClass);
		if (missed) play(position.midi);
		else session.guess(position);
	}
	function change(next: Partial<FretboardSettings>) {
		settings = { ...settings, ...next };
		if (next.notes) usualNotes = null;
	}
	function practiceOnly(notes: number[]) {
		usualNotes ??= settings.notes;
		settings = { ...settings, notes };
	}
	function restart() {
		session.start();
		cardElement?.focus({ preventScroll: true });
	}
	function backToUsual() {
		if (usualNotes) change({ notes: usualNotes });
		restart();
	}
	function handleKeydown(event: KeyboardEvent) {
		if (settingsOpen || !question || !isPageShortcut(event)) return;
		const note = exercise === 'name' ? noteForKey(event) : null;
		if (note !== null && (asking || missed)) {
			if (missed || question.settings.notes.includes(note)) pressName(note);
		} else if (event.key.toLowerCase() === 'r' && answered) play(question.position.midi);
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<main class="page">
	<h1 class="cinder-sr-only">Fretboard</h1>
	<nav class="tiles" aria-label="Exercise">
		{#each EXERCISES as entry (entry.id)}
			<a href={entry.href} aria-current={entry.id === exercise ? 'page' : undefined}>
				{entry.label}
			</a>
		{/each}
	</nav>
	<DrillToolbar
		{summary}
		{session}
		setLength={settings.setLength}
		bind:settingsButton
		onopen={() => (settingsOpen = true)}
		onrestart={restart}
		back={usualNotes && { label: 'Back to usual notes', onclick: backToUsual }}
	/>
	<p class="cinder-sr-only" role="status">{announcement}</p>

	<section class="card" aria-label="Question" tabindex="-1" bind:this={cardElement}>
		<div class="screen">
			{#if session.phase === 'done'}
				<div class="finished">
					<SetScore
						heading="Set finished"
						right={session.rightCount}
						total={session.answers.length}
						note={mixUps.length
							? 'Your misses are below. Play any pair to compare.'
							: 'No misses in this set.'}
					/>
				</div>
			{:else}
				<div class="neck">
					<Fretboard
						tuning={shown.tuning}
						fretCount={shown.fretCount}
						range={{ frets: shown.frets, strings: chosenStrings(shown) }}
						{marks}
						disabled={exercise === 'name' ? !missed : !(asking || missed)}
						onselect={pressFret}
					/>
				</div>
				<div class="below">
					{#if answered && question && guess}
						<div class="heard">
							<DrillVerdict correct={!missed} />
							<div class={['pair', { stacked: exercise !== 'name' }]}>
								{#if exercise === 'name'}
									<HeardSound
										name={midiLabel(question.position.midi, spelling)}
										caption={`the note, fret ${question.position.fret}`}
										tone="note"
										size={72}
										playLabel="Play the note"
										onplay={() => play(question.position.midi)}
									/>
								{:else}
									<HeardSound
										name={targetName(question.position.midi, key)}
										caption={`${countOf(places.length, 'place')} in ${fretsLabel(question.settings.frets)}`}
										tone="note"
										size={72}
										playLabel="Play the note"
										onplay={() => play(question.position.midi)}
									/>
								{/if}
								{#if missed}
									<HeardSound
										name={midiLabel(guess.midi, spelling)}
										caption={exercise === 'name'
											? `your guess, ${distanceLabel(question.position.fret, guess.fret, 'fret')}`
											: `your guess, ${placeOf(guess)}`}
										tone="guess"
										size={72}
										playLabel="Play your guess"
										onplay={() => play(guess.midi)}
									/>
								{/if}
							</div>
						</div>
						{#if missed}
							<NextButton
								label={session.isLastAnswer ? 'See your set' : 'Next note'}
								onclick={() => {
									session.next();
									cardElement?.focus({ preventScroll: true });
								}}
							/>
						{:else}
							<AdvanceTimer milliseconds={ADVANCE_AFTER} />
						{/if}
					{:else if question && asking}
						{#if exercise === 'name'}
							<p class="ask">Which note is marked?</p>
						{:else if exercise === 'find'}
							<div>
								<p class="ask">Find</p>
								<div class="target">{targetName(question.position.midi, key)}</div>
							</div>
						{:else}
							<p class="ask">Find this note</p>
							<div class="notation">
								<MusicNotation
									clef={tuningClef(question.settings.tuning)}
									keySignature={key.signature}
									ariaLabel={`The note to find: ${spokenName(midiLabel(question.position.midi, spelling))}`}
									notes={[
										{ keys: [notationKey(question.position.midi, key.signature)], duration: 'q' }
									]}
								/>
							</div>
						{/if}
						{#if rangeMessage}<p class="message" role="status">{rangeMessage}</p>{/if}
					{:else if mounted && empty}
						<p class="ask" role="status">{emptyMessage}</p>
					{/if}
				</div>
			{/if}
		</div>

		{#if session.phase === 'done'}
			<SetReview
				verb="taken for"
				rows={mixUps.map(({ entry, count }) => ({
					id: `${entry.question.position.midi % 12}-${entry.answer.midi % 12}`,
					asked: targetName(entry.question.position.midi, key),
					answered: targetName(entry.answer.midi, key),
					times: timesLabel(count),
					play: () => play(entry.question.position.midi, entry.answer.midi)
				}))}
				practiceLabel={`Practice these ${review.length} notes`}
				onpractice={() => {
					practiceOnly(review);
					session.start();
				}}
				onagain={() => session.start()}
			/>
		{:else if exercise === 'name'}
			<div class="answers">
				<NotePad
					label="Name the marked note"
					spelling={key.spelling}
					available={missed ? ALL_NOTES : shown.notes}
					quiet={!asking && !missed}
					right={answered && question ? question.position.midi % 12 : null}
					wrong={missed && guess ? guess.midi % 12 : null}
					onpress={pressName}
				/>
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

<SettingsDrawer
	bind:open={settingsOpen}
	size="lg"
	note={empty ? emptyMessage : 'Changes start with the next question.'}
	triggerRef={settingsButton}
>
	<TuningSettings
		id="fretboard-tuning"
		tuning={settings.tuning}
		{saved}
		onchange={(tuning, heard) => {
			settings = withNeck(settings, { tuning });
			if (heard.length)
				sound.play({
					instrument: 'string',
					notes: heard.map((midi) => [midi]),
					step: STRUM_STEP
				});
		}}
	/>
	<NeckRange
		tuning={settings.tuning}
		fretCount={settings.fretCount}
		frets={settings.frets}
		strings={chosenStrings(settings)}
		onfrets={(frets) => change({ frets })}
		onstrings={(strings) => change({ strings: allOrSome(strings, settings.tuning.length) })}
	/>
	<ScaleFields
		id="fretboard-key"
		keyId={settings.keyId}
		notes={settings.notes}
		onchange={(next) => change(next)}
	/>
	<ChoicesGroup
		id="fretboard-octaves"
		label="Octaves"
		options={octaves.map((octave) => ({ value: octave, label: String(octave) }))}
		values={settings.octaves ?? octaves}
		onchange={(next) => change({ octaves: allOrSome(next, octaves.length) })}
	/>
	<ChoiceGroup
		id="fretboard-frets"
		label="Frets on the neck"
		options={([21, 22, 24] as FretCount[]).map((count) => ({
			value: count,
			label: String(count)
		}))}
		value={settings.fretCount}
		onchange={(fretCount) => (settings = withNeck(settings, { fretCount }))}
	/>
	<ChoiceGroup
		id="fretboard-set-length"
		label="Questions in a set"
		options={SET_LENGTHS}
		value={settings.setLength}
		onchange={(setLength) => change({ setLength })}
	/>
</SettingsDrawer>

<style>
	.page {
		gap: 18px;
	}
	.card:not(:focus-visible) {
		outline: none;
	}
	.neck {
		padding: 10px 8px 0;
	}
	.below {
		position: relative;
		min-height: 192px;
		padding: 20px clamp(18px, 2vw, 28px) 24px;
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 18px 32px;
	}
	.heard {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.pair {
		display: flex;
		flex-wrap: wrap;
		gap: 14px 48px;
	}
	.ask {
		margin: 0;
		align-self: center;
		font: 600 1.125rem/1.333 var(--sans);
	}
	.target {
		font: 500 min(104px, 22vw) / 0.92 var(--serif);
		letter-spacing: -0.02em;
		white-space: nowrap;
	}
	.notation {
		flex: 1 1 260px;
		max-width: 380px;
		margin: -20px auto;
	}
	.message {
		margin: 0;
		align-self: center;
		color: #b4b6b6;
	}
	.answers {
		padding: 13px 10px 8px;
	}
	.finished {
		min-height: 420px;
		padding: 24px 28px;
		display: flex;
	}
	@media (max-width: 520px) {
		.below {
			padding: 16px;
			flex-direction: column;
			align-items: stretch;
			justify-content: flex-start;
			gap: 14px;
		}
		/* Auto margins would shrink the staff to nothing in a column. */
		.notation {
			flex: none;
			box-sizing: border-box;
			width: 100%;
		}
		.pair {
			gap: 14px;
		}
		/* "F♯ / G♭" and where the guess was are too long to share a line. */
		.stacked {
			flex-direction: column;
		}
		.pair > :global(*) {
			flex: 1 1 0;
			min-width: min-content;
			align-items: flex-start;
			--name-size: 40px !important;
		}
	}
	@media (max-width: 860px) {
		.neck {
			padding: 0;
		}
		.answers {
			padding: 5px 0 0;
		}
		.finished {
			min-height: 300px;
			padding: 20px;
		}
	}
	/* All three exercises stay on one row, however narrow the phone. */
	@media (max-width: 480px) {
		.tiles {
			flex-wrap: nowrap;
		}
		.tiles a {
			flex: 1 1 auto;
			padding-inline: 8px;
			font-size: 0.875rem;
			line-height: 1.25;
			text-align: center;
		}
	}
</style>
