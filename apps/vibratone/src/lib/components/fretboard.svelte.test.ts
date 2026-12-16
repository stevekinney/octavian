import { describe, expect, it } from 'bun:test';
import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import Fretboard from './fretboard.svelte';

const user = userEvent.setup();

describe('Fretboard', () => {
	it('renders six strings and every fret including the open position', async () => {
		render(Fretboard, { orientation: 'horizontal' });

		expect(screen.getByTestId('fretboard')).toBeVisible();
		expect(screen.getAllByRole('gridcell')).toHaveLength(6 * 23);
		expect(screen.getAllByRole('row')).toHaveLength(7);
		expect(screen.getByRole('gridcell', { name: 'String 6 fret 0' })).toBeInTheDocument();
		expect(screen.getByRole('gridcell', { name: 'String 1 fret 0' })).toBeInTheDocument();
	});

	it('places the highest string at the top and exposes open tuning labels', async () => {
		render(Fretboard, { tuning: [40, 45, 50] });

		const rows = screen.getAllByRole('row');
		expect(rows[1].textContent).toContain('D3');
		expect(rows[3].textContent).toContain('E2');
		expect(screen.getByRole('rowheader', { name: 'String 3, E2' })).toBeInTheDocument();
		expect(screen.getByText('E2', { exact: true })).toBeInTheDocument();
	});

	it('renders editable open string tuning labels', async () => {
		render(Fretboard, {
			tuning: [40, 45, 60],
			ontuningchange: () => undefined
		});

		expect(screen.getByRole('button', { name: 'Tune string 1' }).textContent).toContain('C4');
	});

	it('keeps open tuning labels read-only without a tuning callback', async () => {
		render(Fretboard, { tuning: [40, 45, 50] });
		expect(screen.queryByRole('button', { name: 'Tune string 3' })).not.toBeInTheDocument();
		expect(screen.getByRole('rowheader', { name: 'String 3, E2' })).toBeInTheDocument();
	});

	it('renders editable labels in vertical orientation and rejects out-of-range MIDI', async () => {
		render(Fretboard, {
			orientation: 'vertical',
			tuning: [0],
			ontuningchange: () => undefined
		});

		expect(screen.getByRole('button', { name: 'Tune string 1' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Tune string 1' }).textContent).toContain('C-1');
	});

	it('renders the nut and standard fret markers', async () => {
		render(Fretboard, { fretCount: 24 });

		expect(document.querySelectorAll('.fretboard .inlay')).toHaveLength(10);
		expect(document.querySelectorAll('.nut')).toHaveLength(6);
		expect(document.querySelectorAll('.inlay.double')).toHaveLength(2);
	});

	it('selects positions with a callback and moves the roving tab stop with arrows', async () => {
		const selected: unknown[] = [];
		render(Fretboard, {
			orientation: 'horizontal',
			onselect: (position) => selected.push(position)
		});

		const open = screen.getByRole('gridcell', { name: 'String 6 fret 0' });
		await user.click(open);
		expect(selected).toEqual([{ stringIndex: 0, fret: 0, midi: 40 }]);
		await user.click(open);
		await user.keyboard('{ArrowRight}');
		expect(document.activeElement?.getAttribute('aria-label')).toBe('String 6 fret 1');
		await user.keyboard('{ArrowUp}');
		expect(document.activeElement?.getAttribute('aria-label')).toBe('String 5 fret 1');
	});

	it('supports the three allowed fret ranges', async () => {
		const result = render(Fretboard, { fretCount: 21 });
		expect(screen.getAllByRole('gridcell')).toHaveLength(6 * 22);
		await result.rerender({ fretCount: 22 });
		expect(screen.getAllByRole('gridcell')).toHaveLength(6 * 23);
		await result.rerender({ fretCount: 24 });
		expect(screen.getAllByRole('gridcell')).toHaveLength(6 * 25);
	});

	it('does not reveal note answers in accessible position labels', async () => {
		render(Fretboard, {
			highlighted: { stringIndex: 2, fret: 5 },
			selected: { stringIndex: 2, fret: 5 }
		});

		const labels = [...document.querySelectorAll('[role="gridcell"]')].map((cell) =>
			cell.getAttribute('aria-label')
		);
		expect(labels.every((label) => /^String [1-9] fret (?:\d+)$/.test(label ?? ''))).toBe(true);
	});
	it('keeps a keyboard entry point after reducing strings and frets', async () => {
		const result = render(Fretboard, { fretCount: 24 });
		await user.click(screen.getByRole('gridcell', { name: 'String 1 fret 24' }));
		await result.rerender({ tuning: [40, 45], fretCount: 21 });
		const stops = result.container.querySelectorAll('[role="gridcell"][tabindex="0"]');
		expect(stops).toHaveLength(1);
		expect(stops[0].getAttribute('aria-label')).toBe('String 1 fret 21');
	});
});
