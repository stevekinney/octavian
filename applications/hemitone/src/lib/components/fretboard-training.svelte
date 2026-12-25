<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import type { FretCount, FretPosition } from '../fretboard.ts';
	import { notationKey, pickPosition, tuningClef, tuningSpelling } from '../fretboard.ts';
	import {
		EXERCISES,
		allOrSome,
		chosenStrings,
		fretboardSummary,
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
	import { shortScreen, uprightPhone } from '../phone-layout.svelte.ts';
	import { SoundPlayer } from '../sound-player.svelte.ts';
	import AdvanceTimer from './advance-timer.svelte';
	import ChoiceGroup from './choice-group.svelte';
	import ChoicesGroup from './choices-group.svelte';
	import DrillToolbar from './drill-toolbar.svelte';
	import DrillVerdict from './drill-verdict.svelte';
	import Fretboard, { type FretMark } from './fretboard.svelte';
	import HeardSound from './heard-sound.svelte';
	import NeckRange from './neck-range.svelte';
	import NextButton from './next-button.svelte';
	import NotePad from './note-pad.svelte';
	import NoteStaff from './note-staff.svelte';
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
	const fit = $derived(mounted && (uprightPhone.current || shortScreen.current));
	const shown = $derived(session.phase === 'idle' || !question ? settings : question.settings);
	const key = $derived(keyById(shown.keyId));
	const spelling = $derived(key.spelling);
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

{#snippet noteRead()}
	{#if question}
		<div class="kept">
			<NoteStaff
				clef={tuningClef(question.settings.tuning)}
				fit
				signature={key.signature}
				noteKey={notationKey(question.position.midi, spelling)}
				label={`The note you read: ${spokenName(midiLabel(question.position.midi, spelling))}`}
			/>
			<span class="asked" aria-hidden="true">you read</span>
		</div>
	{/if}
{/snippet}

<svelte:window onkeydown={handleKeydown} />

<main class="page drill">
	<h1 class="cinder-sr-only">Fretboard</h1>
	<nav class="page-links" aria-label="Exercise">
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
		back={usualNotes && { to: 'usual notes', onclick: backToUsual }}
	/>
	<p class="cinder-sr-only" role="status">{announcement}</p>

	<section
		class={['card', exercise, { missed }]}
		aria-label="Question"
		tabindex="-1"
		bind:this={cardElement}
	>
		<div class="screen">
			{#if session.phase === 'done'}
				<div class="finished">
					<SetScore
						heading="Set finished"
						right={session.rightCount}
						total={session.answers.length}
						note={mixUps.length
							? `Play ${mixUps.length === 1 ? 'the' : 'any'} pair to compare.`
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
						{fit}
						closeUp={exercise === 'name' && missed}
						orientation={fit ? (uprightPhone.current ? 'vertical' : 'horizontal') : 'auto'}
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
										caption={`the answer, fret ${question.position.fret}`}
										tone="note"
										size={72}
										playLabel="Play the note"
										onplay={() => play(question.position.midi)}
									/>
								{:else}
									<HeardSound
										name={targetName(question.position.midi, key)}
										caption={missed && exercise === 'read'
											? fit
												? 'answer'
												: 'the answer'
											: fit && uprightPhone.current
												? 'the answer'
												: `the answer, in ${countOf(places.length, 'place')}`}
										picture={missed && exercise === 'read' ? noteRead : undefined}
										tone="note"
										size={72}
										playLabel="Play the note"
										onplay={() => play(question.position.midi)}
									/>
								{/if}
								{#if missed}
									<HeardSound
										name={exercise === 'name'
											? midiLabel(guess.midi, spelling)
											: midiLabel(guess.midi, spelling).replace(/-?\d+$/, '')}
										crossed={exercise !== 'name' && fit && uprightPhone.current}
										caption={exercise === 'name'
											? `your guess, ${distanceLabel(question.position.fret, guess.fret, 'fret')}`
											: fit && exercise === 'read'
												? 'guess'
												: fit && uprightPhone.current
													? 'your guess'
													: `your guess, ${placeOf(guess).replace(' string', '\u00a0string').replace('fret ', 'fret\u00a0')}`}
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
								<NoteStaff
									clef={tuningClef(question.settings.tuning)}
									{fit}
									signature={key.signature}
									noteKey={notationKey(question.position.midi, spelling)}
									label={`The note to find: ${spokenName(midiLabel(question.position.midi, spelling))}`}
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
				practiceLabel="Practice these notes"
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
	note={empty ? emptyMessage : 'Changes start next question'}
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
	/* The staff that was misread, still there to compare with the answer. */
	.kept {
		flex: 0 1 auto;
		min-width: 0;
		height: 88px;
		margin-inline: 8px 24px;
	}
	.kept :global(div),
	.kept :global(svg) {
		width: auto;
		max-width: 100%;
		height: 100%;
	}
	.asked {
		display: none;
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
	@media (max-width: 860px), (max-height: 560px) and (orientation: landscape) {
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
		.page-links {
			justify-content: space-between;
			gap: 8px;
		}
		.page-links a {
			font-size: 0.9375rem;
		}
	}
	@media (max-width: 350px) {
		.page-links a {
			font-size: 0.875rem;
		}
	}
	@media (max-width: 640px) and (orientation: portrait),
		(max-height: 560px) and (orientation: landscape) {
		.page {
			gap: 8px;
		}
		.screen:has(.neck) {
			display: flex;
		}
		.neck {
			flex: 1 1 0;
			min-width: 0;
			display: flex;
		}
		.below {
			flex: 0 0 132px;
			min-height: 0;
			--inset: 12px;
			padding: 14px 12px 12px;
			flex-flow: column nowrap;
			align-items: stretch;
			justify-content: flex-start;
			gap: 12px;
		}
		.ask {
			align-self: auto;
		}
		.target {
			margin-top: 4px;
			font-size: 2.75rem;
			line-height: 1.1;
			white-space: normal;
		}
		.notation {
			flex: none;
			box-sizing: border-box;
			width: 100%;
			max-width: 150px;
			margin: 0;
		}
		.heard,
		.pair {
			gap: 12px;
		}
		.below > .heard :global(.verdict) {
			gap: 6px;
			font-size: 1rem;
		}
		/* A right answer is gone in a moment, so it takes one line. */
		.name:not(.missed) .heard {
			flex-direction: row;
			align-items: center;
			justify-content: space-between;
			gap: 16px;
			padding-bottom: 12px;
		}
		.name:not(.missed) .pair {
			display: block;
		}
		/* The neck above or beside it already shows the fret. */
		.name:not(.missed) .pair :global(.caption) {
			display: none;
		}
		/* Whatever moves the drill on stays at the bottom, by the thumb. */
		.below > :global(.next-button) {
			margin-top: auto;
			padding-inline: 8px;
		}
		/* The question sits in the middle of its column, as large as it allows. */
		.find .below:has(.ask),
		.read .below:has(.ask) {
			justify-content: center;
			text-align: center;
		}
		.notation {
			margin-inline: auto;
		}
		.find .target {
			font-size: 4rem;
		}
		.stacked > :global(.heard) {
			--name-size: 24px !important;
		}
		.stacked :global(.caption) {
			font-size: 0.875rem;
		}
		.finished {
			min-height: 0;
		}
		.answers {
			padding: 0;
		}
		/* After a miss the answer takes the room the names had. */
		.card.missed .answers {
			display: none;
		}
	}
	@media (max-width: 640px) and (orientation: portrait) {
		/* Every fret is a target, so the neck takes the whole width and the words go above it, in one
		   row that keeps its height. Answering never moves the neck. */
		.find .screen,
		.read .screen {
			flex-direction: column-reverse;
		}
		/* A short phone shows shorter frets rather than hiding the last ones. */
		.find .neck,
		.read .neck {
			--smallest: 18px;
		}
		.find .below,
		.read .below {
			--inset: 12px;
			box-sizing: border-box;
			flex: none;
			flex-direction: row;
			align-items: center;
			justify-content: center;
			gap: 12px;
			height: 72px;
			padding: 0 12px;
		}
		.find .below > div:has(> .target) {
			display: flex;
			align-items: center;
			gap: 14px;
		}
		.find .ask,
		.read .ask {
			margin: 0;
		}
		.find .target {
			margin: 0;
			font-size: 3rem;
			line-height: 1;
		}
		.read .notation {
			flex: none;
			width: auto;
			max-width: none;
			height: 56px;
			margin: 0;
		}
		.read .notation :global(div),
		.read .notation :global(svg) {
			width: auto;
			max-width: none;
			height: 100%;
			max-height: none;
		}
		.find .heard,
		.read .heard {
			flex: 1;
			flex-direction: row;
			align-items: center;
			justify-content: space-between;
			gap: 12px;
			margin: 0;
		}
		/* A miss is said by the cross beside the guess, the same one as on the neck. */
		.find.missed .heard > :global(.verdict),
		.read.missed .heard > :global(.verdict) {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
		.find .stacked,
		.read .stacked {
			display: flex;
			flex: 1;
			flex-flow: row nowrap;
			justify-content: flex-end;
			gap: 8px;
		}
		.find .stacked > :global(.heard),
		.read .stacked > :global(.heard) {
			flex: none;
		}
		.find.missed .stacked,
		.read.missed .stacked {
			justify-content: space-between;
		}
		/* The caption goes under the name, beside the button. */
		.find .stacked > :global(.heard),
		.read .stacked > :global(.heard) {
			display: flex !important;
			flex-flow: row nowrap;
			align-items: center;
			gap: 8px !important;
		}
		.find .stacked :global(.words),
		.read .stacked :global(.words) {
			display: block !important;
		}
		/* The answer, its staff and the guess. The cross on the neck plays the guess, so the button
		   gives its room to the staff. */
		.kept {
			height: 56px;
			margin: 0;
		}
		.read.missed .stacked > :global(.heard:has(.kept)) {
			flex: 0 1 auto;
		}
		.read.missed .stacked {
			gap: 16px;
		}
		/* Only the staff gives way when the row is full. */
		.read.missed .stacked > :global(.heard:has(.kept) > .words) {
			flex: none;
		}
		.read.missed .stacked > :global(.heard:not(:has(.kept)) .play) {
			display: none;
		}
		.find .stacked :global(.name),
		.read .stacked :global(.name) {
			font-size: 1.5rem;
			line-height: 1;
		}
		.find .stacked :global(.caption),
		.read .stacked :global(.caption) {
			margin-top: 2px;
			font-size: 0.75rem;
			line-height: 1.2;
			white-space: nowrap;
		}
		.find .below :global(.track),
		.read .below :global(.track) {
			bottom: 4px;
		}
		.find .below > :global(.next-button),
		.read .below > :global(.next-button) {
			flex: none;
			width: 52px;
			min-width: 0;
			height: 44px;
			margin: 0;
			padding: 0;
		}
		.find :global(.next-button .words),
		.read :global(.next-button .words) {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
		.find :global(.next-button .arrow),
		.read :global(.next-button .arrow) {
			display: block;
		}
		/* Nobody taps the neck to name a note, so it closes in on the mark and the names go under it. */
		.name .screen {
			flex-direction: column;
		}
		.name .neck {
			--smallest: 34px;
		}
		.name.missed .neck {
			--smallest: 18px;
		}
		.name .below {
			flex: none;
			--inset: 14px;
			padding: 10px 14px 12px;
		}
		.name .ask {
			text-align: center;
		}
		.name .pair {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (max-height: 560px) and (orientation: landscape) {
		/* The exercises share a line with the settings. */
		.page {
			display: grid;
			grid-template: auto 1fr / auto minmax(0, 1fr);
			gap: 8px clamp(12px, calc(100vw - 640px), 32px);
		}
		.page-links {
			gap: 20px;
		}
		/* Everything that runs the set keeps together, away from the exercises. */
		.page :global(.toolbar) {
			justify-content: flex-end;
		}
		/* Last in the row, so the settings stay put when the other buttons appear. */
		.page :global(.scope) {
			display: contents;
		}
		.page :global(.scope .text-button) {
			order: -2;
		}
		.page :global(.progress) {
			order: -1;
			margin-left: 0;
		}
		.card {
			grid-column: 1 / -1;
		}
		.below {
			flex-basis: 200px;
		}
		.missed .below {
			flex-basis: 250px;
			padding-block: 8px 10px;
			gap: 6px;
		}
		.missed .pair {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		/* One above the other in shared columns, so the staff has room beside the answer. */
		.read.missed .pair {
			grid-template-columns: auto auto auto minmax(0, 1fr);
			align-items: center;
			gap: 6px 10px;
		}
		.read.missed .stacked > :global(.heard) {
			display: grid !important;
			grid-column: 1 / -1;
			grid-template-columns: subgrid;
			align-items: center;
		}
		.kept {
			height: 48px;
			margin: 0;
			justify-self: end;
		}
		.notation {
			max-width: 170px;
		}
		.notation :global(svg) {
			max-height: calc(100svh - 200px);
		}
		.missed .heard {
			gap: 8px;
		}
		.name .pair > :global(.heard) {
			--name-size: 32px !important;
		}
		.name .neck {
			--smallest: 15px;
			--least: 104px;
			/* Only looked at here, never tapped, so the whole neck fits beside the names. */
			--narrowest: 16px;
		}
		.name:not(.missed) .screen {
			flex: 1 1 0 !important;
			flex-direction: column;
		}
		.name:not(.missed) .below {
			flex: none;
			/* As tall as the answer, so the neck keeps its size when it comes. */
			box-sizing: border-box;
			min-height: 72px;
			justify-content: center;
			padding-block: 4px 12px;
		}
		/* Seven names, each as wide as a thumb. */
		.answers {
			display: grid;
			flex: 0 0 max(332px, 46%) !important;
		}
	}
	@media (max-height: 560px) and (orientation: landscape) {
		/* As far from the edge on the right as the string names are on the left. */
		.neck {
			padding-right: 10px;
		}
		.below {
			--inset: 10px;
			padding-inline: 10px;
		}
	}
	/* Six strings a finger wide, on the narrowest phones. */
	@media (max-width: 350px) and (orientation: portrait) {
		.page {
			padding-inline: 10px;
		}
		.find .below,
		.read .below {
			--inset: 10px;
			gap: 8px;
			padding-inline: 10px;
		}
		.read .below:has(.ask) {
			gap: 14px;
		}
		.find .stacked :global(.name),
		.read .stacked :global(.name) {
			font-size: 1.25rem;
		}
		.find .stacked > :global(.heard),
		.read .stacked > :global(.heard) {
			gap: 6px !important;
		}
		/* A smaller cross, because the staff needs the room. */
		.read.missed .stacked {
			gap: 10px;
		}
		.read.missed .stacked :global(.cross) {
			width: 14px;
			height: 14px;
			margin-left: 4px;
		}
		/* Smaller to look at, and still 44px to press. */
		.find .stacked :global(.play),
		.read .stacked :global(.play) {
			--size: 36px !important;
			position: relative;
		}
		.find .stacked :global(.play)::after,
		.read .stacked :global(.play)::after {
			content: '';
			position: absolute;
			inset: -4px;
		}
		.find .below > :global(.next-button),
		.read .below > :global(.next-button) {
			width: 44px;
		}
	}
	@media (max-width: 760px) and (max-height: 560px) and (orientation: landscape) {
		/* Beside the exercises there is room for the settings' picture, not their words. */
		.page :global(.settings) {
			width: 44px;
			justify-content: center;
		}
		.page :global(.settings span) {
			position: absolute;
			width: 1px;
			height: 1px;
			clip-path: inset(50%);
		}
		.page-links {
			gap: 14px;
		}
		/* The way back is a picture here too. As words it looked like a fourth exercise. */
		.page :global(.scope .text-button) {
			width: 44px;
			justify-content: center;
		}
		.page :global(.scope .text-button svg) {
			margin: 0;
		}
		.page :global(.usual) {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
		.page-links a {
			font-size: 0.875rem;
		}
	}
	/* Many small Android phones are 640 wide held sideways. */
	@media (max-width: 680px) and (max-height: 560px) and (orientation: landscape) {
		.missed .below {
			flex-basis: 226px;
			min-width: 0;
			padding-inline: 10px;
			gap: 4px;
		}
		.missed .pair {
			gap: 8px;
		}
	}
	/* The staff takes the height of both rows, so its note can be read. */
	@media (max-height: 560px) and (orientation: landscape) {
		.read.missed .pair {
			position: relative;
		}
		.read.missed .kept {
			position: absolute;
			top: 50%;
			right: 0;
			height: 76px;
			translate: 0 calc(-50% - 9px);
		}
		.asked {
			display: block;
			color: #b4b6b6;
			font-size: 0.8125rem;
			line-height: 18px;
			text-align: center;
		}
		.read.missed .heard {
			gap: 4px;
		}
	}
	@media (max-width: 680px) and (max-height: 560px) and (orientation: landscape) {
		.read.missed .kept {
			height: 64px;
		}
	}
	/* An edge, so the neck doesn't seem to run on under the words. */
	@media (max-height: 560px) and (orientation: landscape) {
		.find .below,
		.read .below,
		.name.missed .below {
			border-left: 1px solid var(--track);
		}
	}
	/* A larger phone has the room for a larger staff. */
	@media (min-width: 800px) and (min-height: 335px) and (max-height: 560px) and (orientation: landscape) {
		.read.missed .below {
			flex-basis: 290px;
		}
		.read.missed .kept {
			height: min(96px, calc(100svh - 256px));
		}
	}
	/* The two sounds share the height above the button, with the staff centered on them. */
	@media (max-height: 560px) and (orientation: landscape) {
		.read.missed .below > .heard {
			flex: 1;
		}
		.read.missed .pair {
			flex: 1;
			align-content: space-evenly;
			row-gap: 0;
		}
	}
	/* Smaller to look at, and as large to press. */
	@media (max-height: 359px) and (orientation: landscape) {
		.read.missed .pair :global(.play) {
			--size: 38px !important;
		}
		.read.missed .pair :global(.play)::after {
			content: '';
			position: absolute;
			inset: -3px;
		}
	}
	/* "E4 string, fret 11" stays on one line, with room to spare for wider letters. */
	@media (max-width: 760px) and (max-height: 560px) and (orientation: landscape) {
		.find.missed .pair {
			grid-template-columns: minmax(0, 4fr) minmax(0, 5fr);
		}
		.find.missed .pair :global(.caption) {
			font-size: 0.8125rem;
		}
	}
</style>
