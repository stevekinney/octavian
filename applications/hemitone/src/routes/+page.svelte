<script lang="ts">
	import Button from '@lostgradient/cinder/button';
	import ToolPicture, { type Tool } from '../lib/components/tool-picture.svelte';

	const tools: readonly { href: string; name: string; summary: string; picture: Tool }[] = [
		{
			href: '/ear-training',
			name: 'Ear training',
			summary: 'Hear a note and name it.',
			picture: 'ear'
		},
		{
			href: '/chord-training',
			name: 'Chord training',
			summary: 'Hear a chord and name its type.',
			picture: 'chord'
		},
		{
			href: '/key-signatures',
			name: 'Key signatures',
			summary: 'Read all 15 major keys from flash cards.',
			picture: 'key'
		},
		{
			href: '/fretboard',
			name: 'Fretboard',
			summary: 'Learn every note on a guitar or bass.',
			picture: 'fretboard'
		},
		{
			href: '/chords',
			name: 'Chord finder',
			summary: 'Find ways to play a chord, or name a shape.',
			picture: 'finder'
		}
	];
</script>

<main class="page home">
	<header>
		<h1>Train your ear and learn the neck</h1>
		<div class="opening">
			<p>
				Hemitone is a free set of music drills that run in your browser. Name notes and chords by
				ear, read key signatures, and find your way around a guitar or bass.
			</p>
			<Button href="/ear-training" variant="primary" size="lg">Start ear training</Button>
		</div>
	</header>
	<ul class="tools">
		{#each tools as tool (tool.href)}
			<li>
				<a class="card tool" href={tool.href}>
					<ToolPicture tool={tool.picture} />
					<span class="words">
						<strong>{tool.name}</strong>
						<span>{tool.summary}</span>
					</span>
				</a>
			</li>
		{/each}
	</ul>
</main>

<aside class="explanation" aria-labelledby="explanation-title">
	<h2 id="explanation-title">How practice works</h2>
	<div class="points">
		<section>
			<h3>Compare by ear</h3>
			<p>
				In every drill, a right answer moves on by itself. A miss waits, so you can hear your guess
				and the answer and compare them.
			</p>
		</section>
		<section>
			<h3>See what needs work</h3>
			<p>
				<a href="/progress">Progress</a> shows which notes, chords and keys you mix up most, and starts
				a set of only those.
			</p>
		</section>
		<section>
			<h3>No account needed</h3>
			<p>Open a drill and start. Your answers are saved in this browser and stay there.</p>
		</section>
	</div>
</aside>

<style>
	.home {
		gap: clamp(28px, 4vw, 48px);
		padding-top: clamp(28px, 5vw, 56px);
	}
	header {
		display: flex;
		flex-direction: column;
		gap: clamp(16px, 2vw, 24px);
	}
	h1 {
		margin: 0;
		font: 500 clamp(2.75rem, 7.1vw, 5.75rem) / 0.98 var(--serif);
		letter-spacing: -0.025em;
		text-wrap: balance;
	}
	/* The button starts where the second card does. */
	.opening {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		align-items: center;
		justify-items: start;
		gap: 20px;
	}
	.opening p {
		max-width: 36rem;
		margin: 0;
		font-size: 1.125rem;
		line-height: 1.5;
	}
	.tools {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 20px;
	}
	li {
		grid-column: span 2;
	}
	li:nth-child(-n + 2) {
		grid-column: span 3;
	}
	.tool {
		height: 100%;
		color: var(--ink);
		text-decoration: none;
	}
	.tool:hover {
		box-shadow: 0 0 0 1px var(--ink);
	}
	.words {
		padding: 9px 13px 11px;
		display: flex;
		flex-direction: column;
		gap: 2px;
		color: var(--subtle);
		text-wrap: pretty;
	}
	strong {
		color: var(--ink);
		font: 500 2rem/1.2 var(--serif);
		letter-spacing: -0.01em;
	}
	@media (max-width: 860px) {
		.opening {
			grid-template-columns: minmax(0, 1fr);
		}
		li,
		li:nth-child(-n + 2) {
			grid-column: span 3;
		}
		li:last-child {
			grid-column: 1 / -1;
		}
		li:last-child .tool {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			align-items: center;
		}
	}
	@media (max-width: 600px) {
		.tools {
			gap: 12px;
		}
		.tool,
		li:last-child .tool {
			display: grid;
			grid-template-columns: minmax(0, 9fr) minmax(0, 11fr);
			align-items: center;
		}
		.words {
			padding: 4px 8px;
		}
		strong {
			font-size: 1.5rem;
		}
		li,
		li:nth-child(-n + 2) {
			grid-column: 1 / -1;
		}
	}
</style>
