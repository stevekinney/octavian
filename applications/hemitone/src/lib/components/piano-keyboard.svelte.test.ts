import { afterEach, describe, expect, it, mock } from 'bun:test';
import { cleanup, render } from '@testing-library/svelte';
import PianoKeyboard from './piano-keyboard.svelte';

afterEach(cleanup);

const EVERY_NOTE = Array.from({ length: 12 }, (_, note) => note);

function mount(properties: Record<string, unknown> = {}) {
	const onpress = mock<(note: number) => void>(() => {});
	const view = render(PianoKeyboard, {
		props: {
			spelling: 'sharp',
			available: EVERY_NOTE,
			comparing: false,
			disabled: false,
			right: null,
			wrong: null,
			step: null,
			onpress,
			...properties
		} as never
	});
	return { onpress, key: (name: string) => view.getByRole('button', { name }) };
}

describe('PianoKeyboard', () => {
	it('answers with the key that was pressed, black keys included', () => {
		const { key, onpress } = mount();
		key('C').click();
		key('F sharp').click();
		expect(onpress.mock.calls).toEqual([[0], [6]]);
	});

	it('names black keys the way the key spells them', () => {
		expect(mount({ spelling: 'flat' }).key('B flat')).toBeTruthy();
	});

	it('takes no answer outside the notes being practiced', () => {
		const { key, onpress } = mount({ available: [0, 2] });
		expect(key('E').getAttribute('aria-disabled')).toBe('true');
		key('E').click();
		expect(onpress).not.toHaveBeenCalled();
	});

	it('says which key was right and which was guessed, and plays every key while comparing', () => {
		const { key, onpress } = mount({ available: [0, 2], comparing: true, right: 2, wrong: 0 });
		expect(key('D, the answer')).toBeTruthy();
		expect(key('C, your guess')).toBeTruthy();
		key('E').click();
		expect(onpress).toHaveBeenCalledWith(4);
	});
});
