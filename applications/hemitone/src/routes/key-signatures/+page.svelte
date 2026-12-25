<script lang="ts">
	import KeySignatures from '../../lib/components/key-signatures.svelte';
	import type { load } from './+page.ts';

	let { data }: { data: ReturnType<typeof load> } = $props();
</script>

{#key `${data.seed}/${data.focus.join()}`}
	<KeySignatures seed={data.seed} focus={data.focus} />
{/key}

<aside class="explanation" aria-labelledby="explanation-title">
	<h2 id="explanation-title">How to read a key signature</h2>
	<div class="points">
		<section>
			<h3>Sharps</h3>
			<p>
				Find the last sharp, the one furthest right. The key is one semitone above it. Three sharps
				end on G♯, so the key is A major.
			</p>
		</section>
		<section>
			<h3>Flats</h3>
			<p>
				With two or more flats, the second-to-last flat names the key. Three flats are B♭, E♭ and
				A♭, so the key is E♭ major.
			</p>
		</section>
		<section>
			<h3>Two to remember</h3>
			<p>
				These two have no shortcut, so learn them by heart. No sharps or flats is C major, and one
				flat is F major.
			</p>
		</section>
	</div>
</aside>
