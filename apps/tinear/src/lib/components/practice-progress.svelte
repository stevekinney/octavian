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
		timesLabel,
		type AnswerRecord,
		type DrillId,
		type SetRecord
	} from '../learning/drills/index.ts';
	import { DRILL_PAGES, describeProgress, subjectName } from '../progress.ts';
	import { SoundPlayer } from '../sound-player.svelte.ts';
	import MixUpList from './mix-up-list.svelte';
	import ProgressChart from './progress-chart.svelte';

	let { drill }: { drill: DrillId } = $props();

	const PAIRS = 5;
	const SETS = 6;
	const sound = new SoundPlayer();
	let mounted = $state(false);
	/** Bumped when the saved history changes under the page. */
	let version = $state(0);
	let confirming = $state(false);
	let clearButton = $state<HTMLButtonElement | null>(null);

	const page = $derived(DRILL_PAGES[drill]);
	const history = $derived.by<{ answers: AnswerRecord[]; sets: SetRecord[] }>(() => {
		void version;
		return mounted
			? { answers: loadAnswers(drill), sets: loadSets(drill) }
			: { answers: [], sets: [] };
	});
	const progress = $derived(describeProgress(drill, history.answers));
	const hasHistory = $derived.by(() => {
		void version;
		return mounted && DRILLS.some((entry) => loadAnswers(entry).length || loadSets(entry).length);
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
		<h1>Progress</h1>
		<nav class="page-links" aria-label="Drill">
			{#each DRILLS as entry (entry)}
				<a
					href={entry === 'ear-training' ? '/progress' : `/progress?drill=${entry}`}
					aria-current={entry === drill ? 'page' : undefined}
				>
					{DRILL_PAGES[entry].label}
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
					<ProgressChart bars={progress.bars} sideways={drill === 'chord-training'} />
				{/key}
			{:else}
				<div class="waiting"></div>
			{/if}
		</section>
		{#if mounted}
			<div class="lists">
				<section class="panel">
					<h2>What you mix up most</h2>
					{#if progress.mixUps.length}
						<MixUpList
							verb={page.verb}
							rows={progress.mixUps.slice(0, PAIRS).map(({ entry, count }) => ({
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
							{#each history.sets.slice(0, SETS) as set (set.at)}
								<li>
									<span class="day">{dayLabel(set.at)}</span>
									<span class="settings">{set.summary}</span>
									<span class="score">{set.right} of {set.total}</span>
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
		<div class="foot">
			<button
				bind:this={clearButton}
				type="button"
				class="text-button"
				aria-haspopup="dialog"
				onclick={() => (confirming = true)}
			>
				Clear history
			</button>
		</div>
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
/>

<style>
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 16px 32px;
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
		display: grid;
		grid-template-columns: 80px minmax(0, 1fr) auto;
		align-items: center;
		gap: 12px;
		border-top: 1px solid var(--edge);
	}
	.day {
		color: var(--subtle);
	}
	.settings {
		font-weight: 500;
	}
	.score {
		font: 500 1.625rem/1.23 var(--serif);
	}
	.foot {
		display: flex;
		justify-content: flex-end;
	}
</style>
