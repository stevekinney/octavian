<script lang="ts">
	import EarTraining from '../../lib/components/ear-training.svelte';
	import type { load } from './+page.ts';

	let { data }: { data: ReturnType<typeof load> } = $props();
</script>

{#key `${data.seed}/${data.focus.join()}`}
	<EarTraining seed={data.seed} focus={data.focus} />
{/key}

<aside class="explanation" aria-labelledby="explanation-title">
	<h2 id="explanation-title">How ear training works</h2>
	<div class="points">
		<section>
			<h3>Listen, then name the note</h3>
			<p>
				Press play and choose the note you hear on the keyboard. A right answer moves on by itself.
			</p>
		</section>
		<section>
			<h3>Compare when you miss</h3>
			<p>
				A miss waits for you. Play the note and your guess, and see how many semitones apart they
				are. You can press any other piano key to hear it too, and none of it is scored.
			</p>
		</section>
		<section>
			<h3>Start with a few notes</h3>
			<p>
				All twelve notes at once is hard. Open the settings to choose a key, the notes to ask and
				octaves from 2 to 6. When single notes feel easy, try <a href="/chord-training">
					chord training
				</a>.
			</p>
		</section>
	</div>
</aside>
