import { expect, it } from 'bun:test';
import { focusAddress, focusPitchClasses, readDrillAddress } from './drill-address.ts';

it('reads back the focus it writes', () => {
	const url = new URL(focusAddress('/chord-training', ['min', 'M7#5']), 'http://localhost');
	expect(readDrillAddress(url)).toEqual({ seed: null, focus: ['min', 'M7#5'] });
});

it('treats an empty seed as none', () => {
	expect(readDrillAddress(new URL('http://localhost/ear-training?seed='))).toEqual({
		seed: null,
		focus: []
	});
});

it('keeps only real notes, once each', () => {
	expect(focusPitchClasses(['4', '4', '12', '-1', 'x', '0'])).toEqual([0, 4]);
});
