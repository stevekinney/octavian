<script lang="ts">
	import FretboardTraining from '../../lib/components/fretboard-training.svelte';
	import { DEFAULT_FRETBOARD_SETTINGS } from '../../lib/fretboard-training.ts';
	import type { load } from './+page.ts';

	let { data }: { data: ReturnType<typeof load> } = $props();
	let settings = $state.raw(DEFAULT_FRETBOARD_SETTINGS);
	// Kept with the settings, so changing the exercise mid-way keeps the way back.
	let usualNotes = $state.raw<typeof settings.notes | null>(null);
</script>

{#key `${data.exercise}/${data.seed}/${data.focus.join()}`}
	<FretboardTraining
		exercise={data.exercise}
		seed={data.seed}
		focus={data.focus}
		bind:settings
		bind:usualNotes
	/>
{/key}

<aside class="explanation" aria-labelledby="explanation-title">
	<h2 id="explanation-title">How to learn the fretboard</h2>
	<div class="points">
		<section>
			<h3>Three ways to practice</h3>
			<p>
				Name the note marks a place and asks what it is. Find the note gives you a name to find on
				the neck. Read the note shows it in notation first.
			</p>
		</section>
		<section>
			<h3>Learn one part at a time</h3>
			<p>
				Open the settings to choose a few frets and strings, then add more when those feel easy.
				From fret 12 the same notes repeat, one octave higher.
			</p>
		</section>
		<section>
			<h3>Use your own tuning</h3>
			<p>
				Choose standard, drop D, DADGAD, open G, bass and others, or tune each string yourself. The
				neck can have 21, 22 or 24 frets.
			</p>
		</section>
	</div>
</aside>
