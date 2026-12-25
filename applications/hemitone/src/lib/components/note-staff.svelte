<script lang="ts">
	// One note on a staff, drawn with the rest of the question. It needs no engraver to download.
	import { signatureSteps, staffNote, type MajorSignature, type StaffClef } from '../staff.ts';
	import { STAFF_GLYPHS } from '../staff-glyphs.ts';

	interface Props {
		clef: Extract<StaffClef, 'treble' | 'bass'>;
		signature: MajorSignature;
		/** A letter, an optional `#` or `b`, and an octave: `c#/4`. */
		noteKey: string;
		label: string;
		/** Cut the empty staff after the note and scale what is left to the room there is. */
		fit?: boolean;
	}
	let { clef, signature, noteKey, label, fit = false }: Props = $props();

	/** Pixels between two staff lines. */
	const SPACE = 10;
	const TOP = 70;
	const HEIGHT = 180;
	/** Glyph outlines are drawn at 1000 units to four spaces. */
	const SCALE = (SPACE * 4) / 1000;
	const NOTEHEAD_WIDTH = 11.8;
	const STEM = 3.5 * SPACE;
	const CLEFS = {
		treble: { path: STAFF_GLYPHS.trebleClef, line: 3 },
		bass: { path: STAFF_GLYPHS.bassClef, line: 1 }
	};
	const SIGNATURE_X = 40;

	const y = (step: number) => TOP + (step * SPACE) / 2;
	const place = (x: number, step: number) => `translate(${x} ${y(step)}) scale(${SCALE} ${-SCALE})`;

	const note = $derived(staffNote(clef, signature, noteKey));
	const advance = $derived(note.signature < 0 ? 10 : 11);
	const accidentalX = $derived(SIGNATURE_X + Math.abs(note.signature) * advance + 12);
	const noteX = $derived(accidentalX + (note.accidental ? 13 : 0));
	const stemUp = $derived(note.step > 4);
	const stemX = $derived(stemUp ? noteX + NOTEHEAD_WIDTH - 0.6 : noteX + 0.6);
	/** A stem from far off the staff reaches back to the middle line. */
	const stemEnd = $derived(
		stemUp ? Math.min(y(note.step) - STEM, y(4)) : Math.max(y(note.step) + STEM, y(4))
	);
	// The drawing grows to hold a note far above or below the staff. Fitted, it holds only what is
	// drawn, so the staff is as large as the room allows: 16 above and 18 below clear either clef.
	const top = $derived(
		fit ? Math.min(TOP - 16, stemEnd - 2, y(note.step) - 8) : Math.min(0, y(note.step) - STEM - 12)
	);
	const bottom = $derived(
		fit
			? Math.max(y(8) + 18, stemEnd + 2, y(note.step) + 8)
			: Math.max(HEIGHT, y(note.step) + STEM + 12)
	);
	const height = $derived(bottom - top);
</script>

<div role="img" aria-label={label}>
	<svg
		width="100%"
		height={fit ? undefined : height}
		viewBox={fit ? `0 0 ${noteX + 30} ${height}` : undefined}
		aria-hidden="true"
	>
		<g transform={`translate(0 ${-top})`}>
			{#each { length: 5 }, line (line)}
				<line x2="100%" y1={y(line * 2)} y2={y(line * 2)} />
			{/each}
			<line x1="0.5" x2="0.5" y1={y(0)} y2={y(8)} />
			<path d={CLEFS[clef].path} transform={place(6, CLEFS[clef].line * 2)} />
			{#each signatureSteps(clef, note.signature) as step, index (index)}
				<path
					data-part="signature"
					d={note.signature < 0 ? STAFF_GLYPHS.flat : STAFF_GLYPHS.sharp}
					transform={place(SIGNATURE_X + index * advance, step)}
				/>
			{/each}
			{#if note.accidental}
				<path
					data-part={note.accidental}
					d={STAFF_GLYPHS[note.accidental]}
					transform={place(accidentalX, note.step)}
				/>
			{/if}
			{#each note.ledgers as step (step)}
				<line
					data-part="ledger"
					x1={noteX - 3}
					x2={noteX + NOTEHEAD_WIDTH + 3}
					y1={y(step)}
					y2={y(step)}
				/>
			{/each}
			<path data-part="note" d={STAFF_GLYPHS.noteheadBlack} transform={place(noteX, note.step)} />
			<line class="stem" x1={stemX} x2={stemX} y1={y(note.step)} y2={stemEnd} />
		</g>
	</svg>
</div>

<style>
	div {
		width: 100%;
		min-width: 0;
	}
	svg {
		display: block;
	}
	line {
		stroke: currentColor;
		stroke-width: 1;
	}
	.stem {
		stroke-width: 1.4;
	}
	path {
		fill: currentColor;
	}
</style>
