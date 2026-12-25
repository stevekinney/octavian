<script lang="ts">
	import ChordTraining from '../../lib/components/chord-training.svelte';
	import type { load } from './+page.ts';

	let { data }: { data: ReturnType<typeof load> } = $props();
</script>

{#key `${data.seed}/${data.focus.join()}`}
	<ChordTraining seed={data.seed} focus={data.focus} />
{/key}

<aside class="explanation" aria-labelledby="explanation-title">
	<h2 id="explanation-title">How chord training works</h2>
	<div class="points">
		<section>
			<h3>Listen, then name the type</h3>
			<p>
				To begin with, every chord has the same root, so only the type changes: major, minor,
				diminished or augmented.
			</p>
		</section>
		<section>
			<h3>Find the note that changed</h3>
			<p>
				When you miss, play the chord and your guess note by note. A minor chord, for example, is a
				major chord with its middle note one semitone lower.
			</p>
		</section>
		<section>
			<h3>Add chords as you improve</h3>
			<p>
				The settings add suspended, seventh, sixth and extended chords, inversions, and the chords
				of one key. To play one on guitar, look it up in the <a href="/chords">chord finder</a>.
			</p>
		</section>
	</div>
</aside>
