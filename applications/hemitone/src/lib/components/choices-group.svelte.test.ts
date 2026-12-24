import { afterEach, describe, expect, it, mock } from 'bun:test';
import { cleanup, render } from '@testing-library/svelte';
import { tick } from 'svelte';
import ChoicesGroup from './choices-group.svelte';

afterEach(cleanup);

function mount(values: number[]) {
	const onchange = mock<(values: number[]) => void>(() => {});
	const view = render(ChoicesGroup, {
		props: {
			id: 'octaves',
			label: 'Octaves',
			options: [2, 3, 4].map((octave) => ({ value: octave, label: String(octave) })),
			values,
			onchange
		} as never
	});
	return { onchange, option: (name: string) => view.getByRole('button', { name }) };
}

describe('ChoicesGroup', () => {
	it('reports a choice switched on, in the order the options are shown', async () => {
		const { onchange, option } = mount([4]);
		await tick();
		expect(onchange).not.toHaveBeenCalled();
		option('2').click();
		await tick();
		expect(onchange.mock.calls).toEqual([[[2, 4]]]);
	});

	it('reports a choice switched off', async () => {
		const { onchange, option } = mount([3, 4]);
		option('3').click();
		await tick();
		expect(onchange.mock.calls).toEqual([[[4]]]);
	});
});
