<script lang="ts">
	import { onMount } from 'svelte';
	import Button from '@lostgradient/cinder/button';
	import ConfirmDialog from '@lostgradient/cinder/confirm-dialog';
	import {
		DRILLS,
		clearHistory,
		dayLabel,
		loadAnswers,
		loadSets,
		rightShare,
		timesLabel,
		type AnswerRecord,
		type DrillId,
		type SetRecord
	} from '../learning/drills/index.ts';
	import { DRILL_PAGES, describeProgress, splitSummary, subjectName } from '../progress.ts';
	import { SoundPlayer } from '../sound-player.svelte.ts';
	import MixUpList from './mix-up-list.svelte';
	import ProgressChart from './progress-chart.svelte';

	let { drill }: { drill: DrillId } = $props();

	const PAIRS = 5;
	const FEWEST_SETS = 3;
	const sound = new SoundPlayer();
	let mounted = $state(false);
	/** Bumped when the saved history changes under the page. */
	let version = $state(0);
	let confirming = $state(false);
	let heading = $state<HTMLElement>();
	let clearButton = $state<HTMLButtonElement | null>(null);

	const page = $derived(DRILL_PAGES[drill]);
	const history = $derived.by<{ answers: AnswerRecord[]; sets: SetRecord[] }>(() => {
		void version;
		return mounted
			? { answers: loadAnswers(drill), sets: loadSets(drill) }
			: { answers: [], sets: [] };
	});
	const progress = $derived(describeProgress(drill, history.answers));
	const mixUps = $derived(progress.mixUps.slice(0, PAIRS));
	/** As many as the mix-ups beside them, so the two lists end together. */
	const sets = $derived(
		history.sets
			.slice(0, Math.max(mixUps.length, FEWEST_SETS))
			.map((set) => ({ ...set, ...splitSummary(set.summary) }))
	);
	const hasHistory = $derived.by(() => {
		void version;
		return mounted && DRILLS.some((entry) => loadAnswers(entry).length || loadSets(entry).length);
	});

	/** Answers named right in each drill, out of a hundred. */
	const shares = $derived.by(() => {
		void version;
		return Object.fromEntries(
			DRILLS.map((entry) => [entry, mounted ? rightShare(loadAnswers(entry)) : null])
		) as Record<DrillId, number | null>;
	});

	onMount(() => {
		mounted = true;
		return () => sound.stop();
	});

	function playPair({ subjectNotes, answerNotes }: AnswerRecord) {
		sound.play({
			instrument: drill === 'fretboard' ? 'string' : 'mallet',
			notes: [[...subjectNotes], [...answerNotes]]
		});
	}
</script>

<svelte:window onstorage={() => (version += 1)} />

<main class="page">
	<header>
		<h1 tabindex="-1" bind:this={heading}>Progress</h1>
		<nav class="tiles" aria-label="Drill">
			{#each DRILLS as entry (entry)}
				<a
					href={entry === 'ear-training' ? '/progress' : `/progress?drill=${entry}`}
					aria-current={entry === drill ? 'page' : undefined}
				>
					{#if shares[entry] === null}
						<span class="none-yet">{mounted ? 'Not started' : ''}</span>
					{:else}
						<span class="share">{shares[entry]}%</span>
					{/if}
					<span>{DRILL_PAGES[entry].label}</span>
				</a>
			{/each}
		</nav>
	</header>

	{#if mounted && history.answers.length === 0}
		<section class="panel empty">
			<h2>Nothing here yet</h2>
			<p>
				Answer a few questions and this page shows which {page.noun}s need the most work.
			</p>
			<Button variant="primary" size="lg" href={`/${drill}`}>
				Go to {page.label.toLowerCase()}
			</Button>
		</section>
	{:else}
		<section class="panel" aria-busy={!mounted}>
			{#if mounted}
				<div class="summary">
					<div>
						<h2>{progress.headline}</h2>
						<p>{progress.detail}</p>
					</div>
					{#if progress.practice}
						<Button variant="primary" size="lg" href={progress.practice.href}>
							{progress.practice.label}
						</Button>
					{/if}
				</div>
				{#key drill}
					<ProgressChart
						bars={progress.bars}
						noun={page.noun}
						sideways={drill === 'chord-training'}
					/>
				{/key}
			{:else}
				<div class="waiting"></div>
			{/if}
		</section>
		{#if mounted}
			<div class="lists">
				<section class="panel">
					<h2>What you mix up most</h2>
					{#if mixUps.length}
						<MixUpList
							rows={mixUps.map(({ entry, count }) => ({
								id: `${entry.subject}/${entry.answer}`,
								asked: subjectName(drill, entry.subject),
								answered: subjectName(drill, entry.answer),
								times: timesLabel(count),
								play: () => playPair(entry)
							}))}
						/>
					{:else}
						<p class="none">No mix-ups yet.</p>
					{/if}
					{#if sound.message}<p role="status">{sound.message}</p>{/if}
				</section>
				<section class="panel">
					<h2>Recent sets</h2>
					{#if history.sets.length}
						<ul>
							<li class="heads" aria-hidden="true">
								<span>Day</span>
								<span>Practiced</span>
								<span>Score</span>
							</li>
							{#each sets as { at, right, total, scope, settings } (at)}
								<li>
									<span class="day">{dayLabel(at)}</span>
									<span class="set">
										<span class="scope">{scope}</span>
										{#if settings.length}
											<span class="settings">
												{#each settings as setting, index (index)}
													<span>{setting}{index < settings.length - 1 ? ',' : ''}</span>{' '}
												{/each}
											</span>
										{/if}
									</span>
									<span class="score">{right} of {total}</span>
								</li>
							{/each}
						</ul>
					{:else}
						<p class="none">Finish a set and its score shows up here.</p>
					{/if}
				</section>
			</div>
		{/if}
	{/if}

	{#if hasHistory}
		<section class="panel stored">
			<div>
				<h2>Your history</h2>
				<p>Answers and sets from all four drills are saved in this browser and nowhere else.</p>
			</div>
			<button
				bind:this={clearButton}
				type="button"
				class="clear"
				aria-haspopup="dialog"
				onclick={() => (confirming = true)}
			>
				Clear history
			</button>
		</section>
	{/if}
</main>

<ConfirmDialog
	bind:open={confirming}
	title="Clear your history?"
	description="Every saved answer and set, from all four drills, is removed from this browser. There is no way to get them back."
	confirmLabel="Clear history"
	destructive
	triggerRef={clearButton}
	onConfirm={() => {
		clearHistory();
		version += 1;
		confirming = false;
	}}
	onExitComplete={() => {
		// The button that opened the dialog goes with the history, so the page's name takes the focus.
		if (!hasHistory) heading?.focus();
	}}
/>

<style>
	header {
		display: flex;
		flex-direction: column;
		gap: 28px;
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}
	.tiles a {
		padding: 12px 16px;
	}
	.none-yet {
		min-height: 2.5rem;
		display: flex;
		align-items: center;
		font-weight: 400;
	}
	.share {
		font: 500 2rem/1.25 var(--serif);
		letter-spacing: -0.01em;
	}
	@media (max-width: 700px) {
		.tiles {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	h1 {
		margin: 0;
		font: 500 clamp(3rem, 5vw, 4rem) / 1 var(--serif);
		letter-spacing: -0.02em;
	}
	h2 {
		margin: 0;
		font: 600 1.25rem/1.4 var(--sans);
	}
	p {
		margin: 0;
		color: var(--subtle);
	}
	.summary {
		margin-bottom: 20px;
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: space-between;
		gap: 16px 32px;
	}
	.waiting {
		height: 340px;
	}
	.empty {
		padding-block: 40px;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 12px;
	}
	.lists {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(420px, 100%), 1fr));
		gap: 20px;
	}
	.lists h2 {
		margin-bottom: 8px;
	}
	.none {
		padding-top: 16px;
		border-top: 1px solid var(--edge);
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		min-height: 60px;
		margin: 0;
		padding: 9px 0;
		display: grid;
		grid-template-columns: 80px minmax(0, 1fr) auto;
		align-items: center;
		gap: 12px;
		border-top: 1px solid var(--edge);
	}
	.heads {
		display: none;
	}
	/* Side by side, the two lists share their headings, lines and rows. */
	@media (min-width: 930px) {
		.lists {
			--row-height: 64px;
		}
		li {
			min-height: var(--row-height);
		}
		.heads {
			min-height: 0;
			padding: 0 0 5px;
			border: 0;
			display: grid;
			color: var(--subtle);
			font-size: 0.8125rem;
			line-height: 1.25;
		}
	}
	.day {
		color: var(--subtle);
	}
	.set {
		min-width: 0;
		display: grid;
	}
	.scope {
		font-weight: 500;
	}
	.settings {
		color: var(--subtle);
		font-size: 0.875rem;
		line-height: 1.43;
	}
	/* A line ends between two settings, never inside "frets 0 to 12". */
	.settings span {
		display: inline-block;
	}
	.score {
		font: 500 1.625rem/1.23 var(--serif);
	}
	/* The day goes under the score, which leaves the words the rest of the row. */
	@media (max-width: 600px) {
		li {
			grid-template-columns: minmax(0, 1fr) auto;
			align-content: center;
			align-items: baseline;
			gap: 0 12px;
		}
		.set {
			display: contents;
		}
		.scope,
		.score {
			grid-row: 1;
		}
		.settings,
		.day {
			grid-row: 2;
		}
		.score,
		.day {
			grid-column: 2;
			text-align: right;
		}
		.score {
			font-size: 1.375rem;
		}
		.day {
			font-size: 0.875rem;
			line-height: 1.43;
		}
	}
	.stored {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 16px 32px;
	}
	.clear {
		min-height: 44px;
		padding: 0 16px;
		border: 1px solid var(--control);
		border-radius: 10px;
		background: var(--face);
		color: var(--ink);
		font: 600 0.9375rem/1.333 var(--sans);
		cursor: pointer;
	}
	.clear:hover {
		background: var(--muted);
	}
</style>
