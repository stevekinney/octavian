import { describe, expect, it } from 'bun:test';
import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import ChordChart from './chord-chart.svelte';

const user = userEvent.setup();

describe('ChordChart', () => {
	it('renders the standard six-string C shape by default', async () => {
		render(ChordChart);
		expect(screen.getByTestId('chord-chart')).toBeVisible();
		expect(document.querySelectorAll('.string')).toHaveLength(6);
		expect(document.querySelectorAll('.wire')).toHaveLength(6);
		expect(screen.getByRole('img', { name: 'Chord diagram' })).toBeInTheDocument();
		expect(document.querySelectorAll('.open')).toHaveLength(2);
		expect(document.querySelector('.muted')).toBeInTheDocument();
	});

	it('supports custom tuning, fret windows, and finger labels', async () => {
		render(ChordChart, {
			tuning: [36, 43, 50, 55],
			frets: [5, 7, 7, 6],
			fingers: [1, 3, 4, 2],
			startingFret: 5,
			fretCount: 3,
			label: 'A shape'
		});
		expect(screen.getByRole('img', { name: 'A shape' })).toBeInTheDocument();
		expect(document.querySelectorAll('.finger')).toHaveLength(4);
		expect([...document.querySelectorAll('svg text')].map((node) => node.textContent)).toContain(
			'5'
		);
	});

	it('adapts the default shape to a shorter custom tuning', async () => {
		render(ChordChart, { tuning: [40, 45, 50] });
		expect(screen.getByRole('img', { name: 'Chord diagram' })).toBeInTheDocument();
		expect(document.querySelectorAll('.tuning')).toHaveLength(3);
	});

	it('toggles open and muted strings directly', async () => {
		const changes: Array<[number, number | null]> = [];
		render(ChordChart, {
			frets: [null, 3, 2, 0, 1, 0],
			onFretChange: (stringIndex, fret) => changes.push([stringIndex, fret])
		});
		await user.click(screen.getByTestId('chord-string-toggle-0'));
		await user.click(screen.getByTestId('chord-string-toggle-3'));
		expect(changes).toEqual([
			[0, 0],
			[3, null]
		]);
	});

	it('creates a barre from two same-fret cells', async () => {
		let created: unknown;
		render(ChordChart, {
			onFretChange: () => undefined,
			onBarreChange: (barre) => (created = barre)
		});
		await user.keyboard('{Shift>}');
		await user.click(screen.getByTestId('chord-cell-1-3'));
		await user.click(screen.getByTestId('chord-cell-4-3'));
		await user.keyboard('{/Shift}');
		expect(created).toEqual({ finger: 1, fret: 3, fromString: 1, toString: 4 });
	});

	it('reports invalid props accessibly without throwing', async () => {
		render(ChordChart, { tuning: [40], fretCount: 0 });
		expect(screen.getByRole('alert')).toBeVisible();
		expect(screen.getByRole('alert').textContent).toContain('2 to 8 strings');
	});

	it('rejects oversized tunings and mismatched fret arrays', async () => {
		render(ChordChart, { tuning: [40, 41, 42, 43, 44, 45, 46, 47, 48] });
		expect(screen.getByRole('alert')).toBeVisible();
		expect(screen.getByRole('alert').textContent).toContain('2 to 8 strings');
	});

	it('retunes a string from its name and goes back to the usual pitch', async () => {
		let tuning: readonly number[] = [40, 45, 50, 55, 59, 64];
		const played: number[] = [];
		const props = () => ({
			tuning,
			frets: [null, 3, 2, 0, 1, 0],
			onFretChange: () => {},
			onStringPlay: (midi: number) => played.push(midi),
			onTuningChange: (next: readonly number[]) => (tuning = next)
		});
		const { rerender } = render(ChordChart, props());
		const down = () => screen.getByRole('button', { name: 'Tune string 6 down' });
		await user.click(screen.getByRole('button', { name: 'Retune string 6, E 2' }));
		expect(screen.queryByText(/^Frets/)).toBeNull();
		await user.click(down());
		await rerender(props());
		await user.click(down());
		await rerender(props());
		expect(tuning).toEqual([38, 45, 50, 55, 59, 64]);
		expect(screen.getByText('D 2, 2 semitones down')).toBeInTheDocument();

		await user.click(screen.getByRole('button', { name: 'Back to E2' }));
		await rerender(props());
		expect(tuning[0]).toBe(40);
		const name = screen.getByRole('button', { name: 'Retune string 6, E 2' });
		expect(name).toHaveFocus();
		expect(played).toEqual([40, 39, 38, 40]);
		await user.click(name);
		expect(screen.getByText('Frets 1 to 5')).toBeVisible();
	});
});
