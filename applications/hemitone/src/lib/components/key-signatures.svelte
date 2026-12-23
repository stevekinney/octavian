<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import Button from '@lostgradient/cinder/button';
	import {
		FLAT_KEYS,
		KEY_CARDS,
		SHARP_KEYS,
		majorScale,
		signatureClue,
		signatureLabel,
		type KeySignatureCard
	} from '../key-signatures.ts';
	import {
		DrillSession,
		randomFrom,
		saveAnswer,
		saveSet,
		shuffle
	} from '../learning/drills/index.ts';
	import { spokenName } from '../music.ts';
	import { isPageShortcut } from '../practice-scope.ts';
	import { SoundPlayer } from '../sound-player.svelte.ts';
	import { STAFF_CLEFS, type StaffClef } from '../staff.ts';
	import AdvanceTimer from './advance-timer.svelte';
	import AnswerButton from './answer-button.svelte';
	import ChoiceGroup from './choice-group.svelte';
	import DrillToolbar from './drill-toolbar.svelte';
	import DrillVerdict from './drill-verdict.svelte';
	import HeardSound from './heard-sound.svelte';
	import NextButton from './next-button.svelte';
	import SetScore from './set-score.svelte';
	import SettingsDrawer from './settings-drawer.svelte';
	import SignatureStaff from './signature-staff.svelte';

	interface Props {
		seed: string | null;
		focus: readonly string[];
	}
	let { seed, focus }: Props = $props();

	type Card = KeySignatureCard & { readonly clef: StaffClef };
	const ADVANCE_AFTER = 2300;
	/** Half of the turn: the moment the far side of the card faces you. */
	const TURNED = 320;

	const random = untrack(() => randomFrom(seed));
	const focused = untrack(() => KEY_CARDS.filter((card) => focus.includes(card.id)));
	const sound = new SoundPlayer();

	let clef = $state<StaffClef>('treble');
	let deck = $state.raw<readonly KeySignatureCard[]>(focused.length ? focused : KEY_CARDS);
	let deals = $state(0);
	let settingsOpen = $state(false);
	let settingsButton = $state<HTMLButtonElement | null>(null);
	let cardElement = $state<HTMLElement>();

	const session = new DrillSession<Card, string>({
		draw: (answered) => {
			const next = deck[answered.length];
			return next ? { ...next, clef } : null;
		},
		isCorrect: (question, answer) => question.id === answer,
		setLength: () => deck.length,
		advanceAfter: ADVANCE_AFTER,
		onask: () => {
			deals += 1;
			sound.stop();
		},
		onanswer: ({ question, answer, correct }, responseTime) => {
			play(question);
			saveAnswer('key-signatures', {
				at: Date.now(),
				responseTime,
				subject: question.id,
				answer,
				correct,
				subjectNotes: [question.tonic],
				answerNotes: [cardFor(answer).tonic]
			});
		},
		onfinish: (answers) => {
			sound.stop();
			if (answers.length === 0) return;
			saveSet({
				at: Date.now(),
				drill: 'key-signatures',
				summary,
				right: answers.filter((entry) => entry.correct).length,
				total: answers.length
			});
		}
	});

	const clefLabel = $derived(STAFF_CLEFS.find((entry) => entry.value === clef)!.label);
	const summary = $derived(
		`${deck.length === KEY_CARDS.length ? 'Major keys' : deck.length === 1 ? 'The key you missed' : 'Keys you missed'}, ${clefLabel.toLowerCase()} clef`
	);
	const question = $derived(session.question);
	const answered = $derived(session.phase === 'right' || session.phase === 'missed');
	const guessed = $derived(session.answer === null ? null : cardFor(session.answer));
	const turned = $derived(answered || session.phase === 'done');
	const missedCards = $derived(
		KEY_CARDS.filter((card) =>
			session.answers.some((entry) => !entry.correct && entry.question.id === card.id)
		)
	);
	const remaining = $derived(
		deck.length - session.answers.length - (session.phase === 'ask' ? 1 : 0)
	);
	const pile = $derived(Math.min(3, Math.max(0, Math.ceil(remaining / 4))));
	const hint = $derived(
		sound.message ||
			(session.phase === 'missed'
				? 'Press any key to hear its scale. Nothing you play now is scored.'
				: session.phase === 'done'
					? ''
					: 'Each column adds one sharp or one flat.')
	);
	const announcement = $derived.by(() => {
		if (!question || !guessed || !answered) return '';
		return session.phase === 'right'
			? `Correct, ${spokenName(question.name)} major.`
			: `Not quite. This is ${spokenName(question.name)} major, ${signatureLabel(question)}. You guessed ${spokenName(guessed.name)} major.`;
	});

	onMount(() => {
		deal(deck);
		return () => {
			session.dispose();
			sound.stop();
		};
	});

	let wasOpen = false;
	$effect(() => {
		if (settingsOpen === wasOpen) return;
		wasOpen = settingsOpen;
		untrack(() => (settingsOpen ? session.hold() : session.release()));
	});

	function cardFor(id: string): KeySignatureCard {
		return KEY_CARDS.find((card) => card.id === id)!;
	}
	function deal(cards: readonly KeySignatureCard[]) {
		deck = shuffle(cards, random);
		session.start();
	}
	/** Shuffled again, so the cards already seen do not come back in the same order. */
	function restart(cards: readonly KeySignatureCard[]) {
		deal(cards);
		cardElement?.focus({ preventScroll: true });
	}
	function play(card: KeySignatureCard) {
		sound.play({ instrument: 'mallet', notes: majorScale(card).map((note) => [note]), step: 0.16 });
	}
	function press(card: KeySignatureCard) {
		if (session.phase === 'missed') play(card);
		else session.guess(card.id);
	}
	function next() {
		session.next();
		cardElement?.focus({ preventScroll: true });
	}
	function markFor(card: KeySignatureCard) {
		if (!answered) return null;
		if (card.id === question?.id) return 'right';
		return card.id === guessed?.id ? 'wrong' : null;
	}
	function staffLabel(card: Card, showKey: boolean): string {
		const clefName = STAFF_CLEFS.find((entry) => entry.value === card.clef)!.label;
		return `${clefName} clef with ${signatureLabel(card)}${showKey ? `. The key note, ${spokenName(card.name)}, is marked` : ''}`;
	}
	function handleKeydown(event: KeyboardEvent) {
		if (settingsOpen || !isPageShortcut(event)) return;
		if (event.key.toLowerCase() === 'r' && answered && question) play(question);
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<main class="page">
	<h1 class="cinder-sr-only">Key signatures</h1>
	<DrillToolbar
		{summary}
		{session}
		setLength={deck.length}
		unit="card"
		bind:settingsButton
		onopen={() => (settingsOpen = true)}
		onrestart={() => restart(deck)}
		back={deck.length < KEY_CARDS.length && session.phase !== 'done'
			? { label: 'Back to all 15 keys', onclick: () => restart(KEY_CARDS) }
			: null}
	/>
	<p class="cinder-sr-only" role="status">{announcement}</p>

	<section class="table" aria-label="Card" tabindex="-1" bind:this={cardElement}>
		{#each { length: pile }, index (index)}
			<div class="under" style:--depth={index + 1} aria-hidden="true"></div>
		{/each}
		<div class={['dealt', deals > 1 && session.phase === 'ask' && (deals % 2 ? 'odd' : 'even')]}>
			<div class={['turning', { turned, still: session.phase === 'ask' }]}>
				<div class="screen side front" aria-hidden={turned} inert={turned}>
					{#if question}
						<div class="staff">
							<SignatureStaff
								clef={question.clef}
								count={question.count}
								label={staffLabel(question, false)}
							/>
						</div>
						<p class="ask">Which major key is this?</p>
					{/if}
				</div>
				<div class="screen side back" aria-hidden={!turned} inert={!turned}>
					{#if answered && question && guessed}
						<div class="words">
							<DrillVerdict correct={session.phase === 'right'} />
							<HeardSound
								name={`${question.name} major`}
								caption={signatureLabel(question)}
								tone="note"
								size={72}
								playLabel="Play the scale of the key"
								onplay={() => play(question)}
							/>
							{#if session.phase === 'missed'}
								<HeardSound
									name={`${guessed.name} major`}
									caption={`your guess, ${signatureLabel(guessed)}`}
									tone="guess"
									size={72}
									playLabel="Play the scale you guessed"
									onplay={() => play(guessed)}
								/>
							{/if}
							{#if session.phase === 'missed'}
								<div class="actions">
									<NextButton
										label={session.isLastAnswer ? 'See your score' : 'Next card'}
										focusAfter={TURNED}
										onclick={next}
									/>
								</div>
							{/if}
						</div>
						<div class="reading">
							<SignatureStaff
								clef={question.clef}
								count={question.count}
								tonic={question.name[0]}
								label={staffLabel(question, true)}
							/>
							<p class="clue">{signatureClue(question)}</p>
						</div>
						{#if session.phase === 'right'}<AdvanceTimer milliseconds={ADVANCE_AFTER} />{/if}
					{:else if session.phase === 'done'}
						<SetScore
							heading="Deck finished"
							right={session.rightCount}
							total={session.answers.length}
						>
							<div class="actions">
								<NextButton
									label={missedCards.length === 0
										? 'Shuffle and go again'
										: missedCards.length === 1
											? 'Practice the card you missed'
											: `Practice the ${missedCards.length} cards you missed`}
									focusAfter={TURNED}
									onclick={() => deal(missedCards.length ? missedCards : KEY_CARDS)}
								/>
								{#if missedCards.length || deck.length < KEY_CARDS.length}
									<Button
										variant="secondary"
										size="lg"
										class="squash"
										onclick={() => deal(KEY_CARDS)}
									>
										All 15 keys
									</Button>
								{/if}
							</div>
						</SetScore>
					{/if}
				</div>
			</div>
		</div>
	</section>

	<div class="answers" role="group" aria-label="Major keys">
		{#each [SHARP_KEYS, FLAT_KEYS] as keys, row (row)}
			<div class="row" role="group" aria-label={row ? 'Flat keys' : 'Sharp keys, and C'}>
				{#if row}<span class="wide-only"></span>{/if}
				{#each keys as card (card.id)}
					<AnswerButton
						label={card.name}
						spoken={`${spokenName(card.name)} major`}
						mark={markFor(card)}
						disabled={session.phase !== 'ask' && session.phase !== 'missed'}
						onclick={() => press(card)}
					/>
				{/each}
			</div>
		{/each}
	</div>
	{#if hint}<p
			class={['hint', { problem: sound.message }]}
			role={sound.message ? 'status' : undefined}
		>
			{hint}
		</p>{/if}
</main>

<SettingsDrawer
	bind:open={settingsOpen}
	note="Changes start with the next card."
	triggerRef={settingsButton}
>
	<ChoiceGroup
		id="signature-clef"
		label="Clef"
		options={STAFF_CLEFS}
		value={clef}
		onchange={(next) => (clef = next)}
	/>
</SettingsDrawer>

<style>
	.table {
		position: relative;
		display: grid;
		min-height: 372px;
		margin-bottom: 14px;
		perspective: 3600px;
	}
	.table:not(:focus-visible) {
		outline: none;
	}
	.under {
		position: absolute;
		z-index: calc(var(--depth) * -1);
		left: calc(var(--depth) * 8px);
		right: calc(var(--depth) * 8px);
		bottom: calc(var(--depth) * -6px);
		height: 60px;
		border: 1px solid var(--control);
		border-radius: 14px;
		background: var(--face);
	}
	/* Keeps the pile above the page and below the card. */
	.table {
		isolation: isolate;
	}
	/* Both sides share one grid cell, so larger text makes the whole card taller. */
	.dealt,
	.turning {
		display: grid;
		min-width: 0;
	}
	.side {
		grid-area: 1 / 1;
		min-width: 0;
	}
	.dealt,
	.turning {
		transform-style: preserve-3d;
	}
	.turning.turned {
		transform: rotateY(180deg);
	}
	.side {
		border-radius: 14px;
		backface-visibility: hidden;
	}
	.front {
		padding: 22px 28px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
	}
	.back {
		padding: 24px 28px;
		transform: rotateY(180deg);
		display: flex;
		align-items: center;
		gap: 32px;
	}
	.staff {
		width: 100%;
		max-width: 620px;
	}
	.ask {
		margin: 0;
		font-size: 1.0625rem;
		font-weight: 500;
	}
	.words,
	.reading {
		flex: 1 1 0;
		min-width: 0;
	}
	.words {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.clue {
		margin: 6px 0 0;
		font-size: 1.0625rem;
		line-height: 1.47;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}
	.answers {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.row {
		display: grid;
		grid-template-columns: repeat(8, minmax(0, 1fr));
		gap: 8px;
	}
	@media (max-width: 860px) {
		.table {
			min-height: 396px;
		}
		.front,
		.back {
			padding: 20px;
		}
		/* The names keep their width, and the staff takes what is left. */
		.words {
			flex: none;
		}
		.row {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
	/* Short while it asks, so the keys show on a phone. It grows when it turns over. */
	@media (max-width: 640px) {
		.table {
			min-height: 240px;
		}
		.back {
			flex-direction: column;
			align-items: stretch;
			justify-content: space-between;
			gap: 12px;
		}
		.reading {
			flex: none;
		}
		.reading :global(svg) {
			display: block;
			max-width: 340px;
		}
		.clue {
			margin: 0;
			font-size: 1rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.turning:not(.still) {
			transition: transform 0.56s cubic-bezier(0.35, 0, 0.25, 1);
		}
		.odd {
			animation: deal-odd 0.42s cubic-bezier(0.2, 0.7, 0.3, 1);
		}
		.even {
			animation: deal-even 0.42s cubic-bezier(0.2, 0.7, 0.3, 1);
		}
	}
	@keyframes deal-odd {
		from {
			transform: translateY(26px) scale(0.965);
			opacity: 0;
		}
	}
	@keyframes deal-even {
		from {
			transform: translateY(26px) scale(0.965);
			opacity: 0;
		}
	}
</style>
