<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import Button from '@lostgradient/cinder/button';
	import ChoiceGrid from '@lostgradient/cinder/choice-grid';
	import ChoiceGridItem from '@lostgradient/cinder/choice-grid-item';
	import {
		KEY_CARDS,
		KEYS_BY_FIFTHS,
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
	import ChoiceGroup from './choice-group.svelte';
	import DrillToolbar from './drill-toolbar.svelte';
	import DrillVerdict from './drill-verdict.svelte';
	import HeardSound from './heard-sound.svelte';
	import MarkIcon from './mark-icon.svelte';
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
					: 'C is in the middle. Each key to its right adds a sharp, and each key to its left adds a flat.')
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
	function press(id: string) {
		if (session.phase === 'missed') play(cardFor(id));
		else session.guess(id);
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

<main class="page drill">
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
			? { to: 'all 15 keys', onclick: () => restart(KEY_CARDS) }
			: null}
	/>
	<p class="cinder-sr-only" role="status">{announcement}</p>

	<div class="play">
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
									caption={`the answer, ${signatureLabel(question)}`}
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
							<div class={['reading', { brief: session.phase === 'right' }]}>
								<SignatureStaff
									clef={question.clef}
									count={question.count}
									tonic={question.name}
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
								{#if missedCards.length}
									<p class="missed-title" aria-hidden="true">Missed</p>
									<ul
										class={['misses', { many: missedCards.length > 5 }]}
										aria-label="Keys you missed"
									>
										{#each missedCards as card (card.id)}
											<li>
												<span class="missed-key">{card.name} major</span>
												<span class={['signature', { wordy: card.count === 0 }]}>
													{signatureLabel(card)}
												</span>
												{#if card.count === 0}<span class="short-only">no sharps</span>{/if}
											</li>
										{/each}
									</ul>
								{/if}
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
									{#if missedCards.length < KEY_CARDS.length && (missedCards.length || deck.length < KEY_CARDS.length)}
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

		<ChoiceGrid
			class={session.phase === 'missed' || session.phase === 'done' ? 'answers covered' : 'answers'}
			ariaLabel="Major keys"
			onActivate={press}
		>
			{#each KEYS_BY_FIFTHS as card (card.id)}
				{const mark = $derived(markFor(card))}
				<ChoiceGridItem
					class={mark ? `answer ${mark}` : 'answer'}
					value={card.id}
					disabled={session.phase !== 'ask' && session.phase !== 'missed'}
				>
					<span class="answer-name" aria-hidden="true">
						{#if mark === 'right'}<span class="answer-dot pop"></span>{/if}
						{#if mark === 'wrong'}<MarkIcon kind="cross" />{/if}
						{card.name}
					</span>
					<span class="cinder-sr-only">
						{spokenName(card.name)} major{mark === 'right'
							? ', the answer'
							: mark === 'wrong'
								? ', your guess'
								: ''}
					</span>
				</ChoiceGridItem>
			{/each}
		</ChoiceGrid>
	</div>
	{#if hint}<p
			class={['hint', { problem: sound.message }]}
			role={sound.message ? 'status' : undefined}
		>
			{hint}
		</p>{/if}
</main>

<SettingsDrawer bind:open={settingsOpen} note="Changes start next card" triggerRef={settingsButton}>
	<ChoiceGroup
		id="signature-clef"
		label="Clef"
		options={STAFF_CLEFS}
		value={clef}
		onchange={(next) => (clef = next)}
	/>
</SettingsDrawer>

<style>
	.play {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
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
	.misses,
	.missed-title,
	.short-only {
		display: none;
	}
	/* Fifteen keys fill one row or three rows of five, and C is the middle key in both. */
	.play :global(.answers) {
		display: grid;
		grid-template-columns: repeat(15, minmax(0, 1fr));
		gap: 8px;
	}
	.play :global(.answers > .answer) {
		--cinder-surface-hover: var(--face);
		min-block-size: 48px;
		padding: 4px 8px;
		border: 1px solid var(--control);
		border-radius: 10px;
		background: var(--face);
		color: var(--ink);
	}
	.play :global(.answers > .answer:hover:not([aria-disabled])) {
		border-color: var(--ink);
	}
	.play :global(.answers > .answer:focus-visible) {
		outline: 2px solid var(--cinder-ring-color);
		outline-offset: 2px;
		box-shadow: none;
	}
	.play :global(.answers > .answer.right) {
		border-color: var(--ink);
		background: var(--ink);
		color: var(--paper);
	}
	.play :global(.answers > .answer.wrong) {
		background: var(--muted);
	}
	.answer-name {
		display: flex;
		align-items: center;
		gap: 8px;
		font: 600 0.9375rem/1.333 var(--sans);
	}
	.answer-dot {
		flex: none;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--dot);
	}
	@media (max-width: 860px), (max-height: 560px) and (orientation: landscape) {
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
		.play :global(.answers) {
			grid-template-columns: repeat(5, minmax(0, 1fr));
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
	/* The score names the keys that were missed, and the card is as tall as the list. */
	@media (max-width: 640px) and (orientation: portrait) {
		.play:has(:global(.score)),
		.table:has(:global(.score)) {
			flex: 0 0 auto;
		}
		.back:has(> :global(.score)) {
			padding: 14px 16px 16px;
		}
		.missed-title {
			display: block;
			flex: 1 0 100%;
			margin: 6px 0 4px;
			color: #b4b6b6;
			font-size: 0.8125rem;
			line-height: 1.2;
		}
		.misses {
			display: block;
			flex: 1 0 100%;
			max-height: calc(100svh - 358px);
			margin: 0 0 14px;
			padding: 0;
			overflow-y: auto;
			list-style: none;
		}
		.misses li {
			margin: 0;
			display: flex;
			align-items: baseline;
			justify-content: space-between;
			gap: 12px;
			padding: 6px 0;
			border-top: 1px solid var(--screen-edge);
			color: #b4b6b6;
		}
		.missed-key {
			color: #ffffff;
			font: 500 1.5rem/1.2 var(--serif);
		}
	}
	/* More than five go in two columns, so all fifteen fit on the smallest phone. */
	@media (max-width: 640px) and (orientation: portrait) {
		.misses.many {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			column-gap: 16px;
			max-height: calc(100svh - 338px);
		}
		.many li {
			gap: 4px;
			padding: 2px 0;
			font-size: 0.8125rem;
			line-height: 1.2;
			white-space: nowrap;
		}
		.many .missed-key {
			font-size: 1.125rem;
		}
		.many .wordy {
			display: none;
		}
		.many .short-only {
			display: inline;
		}
	}
	@media (max-width: 350px) and (orientation: portrait) {
		.misses.many {
			column-gap: 12px;
		}
		.back .actions :global(.next-button) {
			font-size: 0.9375rem;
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
	@media (max-width: 640px) and (orientation: portrait),
		(max-height: 560px) and (orientation: landscape) {
		.play {
			flex: 1 1 auto;
			gap: 8px;
		}
		.table {
			flex: 1 1 170px;
			min-height: 0;
			margin-bottom: 12px;
		}
		/* A thinner pile, clear of the edge of the screen. */
		.under {
			bottom: calc(var(--depth) * -4px);
		}
		.front,
		.back {
			--inset: 16px;
			padding: 10px 16px;
		}
		.staff {
			max-width: 300px;
		}
		.words > :global(.heard) {
			--name-size: 36px !important;
		}
		/* One column after a miss, with whatever moves the deck on at the bottom, by the thumb. */
		.back:has(.reading) {
			justify-content: center;
			gap: 10px 24px;
		}
		.back:has(.reading) .words {
			display: contents;
		}
		.back .words .actions {
			order: 1;
			margin-top: auto;
			display: flex;
		}
		.back:has(.words .actions) .words > :global(:first-child) {
			margin-top: auto;
		}
		/* The lines run on to the edge of the button below, without making the staff taller. */
		.reading {
			overflow: hidden;
		}
		.reading :global(svg) {
			max-width: 270px;
			overflow: visible;
		}
		.clue {
			font-size: 1rem;
			line-height: 1.375;
		}
		/* After a miss the card covers the answers, so all of it shows at once. */
		.play :global(.answers.covered) {
			display: none;
		}
		.play :global(.answers) {
			gap: 6px;
		}
	}
	@media (max-width: 640px) and (max-height: 640px) and (orientation: portrait),
		(max-height: 560px) and (orientation: landscape) {
		/* A right answer is gone in a moment, so its card stays the size it was, without the staff or the words about it. */
		.brief {
			display: none;
		}
		.back:has(.brief) {
			flex-direction: column;
			align-items: stretch;
			justify-content: center;
		}
		.back:has(.brief) .words > :global(.heard) {
			--name-size: 40px !important;
		}
	}
	/* Sideways the missed keys go beside the score, and more than five make three columns. */
	@media (max-height: 560px) and (orientation: landscape) {
		/* The score starts the card, and what to do next ends it. */
		.back:has(> :global(.score)) {
			align-items: stretch;
			padding-block: 14px;
		}
		/* Five rows of keys, when nearly every one was missed. */
		.back:has(.misses > :nth-child(13)) {
			padding-block: 9px 16px;
		}
		/* The names keep a column of their own, so the counts line up. */
		.many .missed-key {
			flex: 0 0 4.25rem;
		}
		.misses:has(> :nth-child(13)) .missed-key {
			line-height: 1.05;
		}
		.back > :global(.score > .actions) {
			margin-top: auto;
		}
		.back > :global(.score:has(.misses)) {
			display: grid;
			grid-template: auto 1fr auto / auto minmax(0, 1fr);
			gap: 2px 40px;
		}
		.missed-title {
			grid-area: 1 / 2;
			align-self: center;
			display: block;
			margin: 0;
			color: #b4b6b6;
			font-size: 0.8125rem;
			line-height: 1.2;
		}
		.misses {
			grid-area: 2 / 2;
			align-self: start;
			display: grid;
			max-height: 100%;
			margin: 0 0 4px;
			padding: 0;
			overflow-y: auto;
			list-style: none;
		}
		.misses.many {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			column-gap: 16px;
		}
		.misses li {
			margin: 0;
			display: flex;
			align-items: baseline;
			gap: 8px;
			color: #b4b6b6;
			font-size: 0.8125rem;
			line-height: 1.2;
			white-space: nowrap;
		}
		.missed-key {
			color: #ffffff;
			font: 500 1.125rem/1.15 var(--serif);
		}
		.many .wordy {
			display: none;
		}
		.many .short-only {
			display: inline;
		}
		.misses + .actions {
			grid-column: 1 / -1;
		}
	}
	@media (max-height: 560px) and (orientation: landscape) {
		.play {
			flex-direction: row;
			align-items: stretch;
			gap: 12px;
		}
		.table,
		.play :global(.answers) {
			flex: 1 1 0;
			min-width: 0;
		}
		.table {
			margin-bottom: 10px;
		}
		.play :global(.answers) {
			margin-bottom: 10px;
		}
		.back {
			padding-block: 10px 10px;
		}
		.back:has(.words .actions) {
			display: grid;
			grid-template: auto auto 1fr / repeat(2, minmax(0, 1fr));
			gap: 4px 24px;
		}
		.back:has(.words .actions) .words > :global(*) {
			grid-column: 1;
			margin-top: 0 !important;
		}
		.back:has(.words .actions) .reading {
			grid-area: 1 / 2 / span 3 / auto;
			align-self: start;
		}
		.back .words .actions {
			grid-area: 3 / 2 !important;
			align-self: end;
		}
		/* Short enough to leave two lines for the clue above the button. */
		.reading :global(svg) {
			max-width: 150px;
		}
	}
	/* A taller phone gives the card the same space at the top as at the sides. */
	@media (max-height: 560px) and (orientation: landscape) {
		.back:has(.words .actions) {
			padding-block: clamp(10px, calc((100svh - 330px) / 2), 16px);
		}
	}
</style>
