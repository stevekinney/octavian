import { describe, expect, it } from 'bun:test';

import { redirectToPublicAddress } from './public-address.ts';

const locationFor = (address: string) =>
	redirectToPublicAddress(new Request(address))?.headers.get('location') ?? null;

describe('redirectToPublicAddress', () => {
	it.each([
		['http://hemitone.app/fretboard?exercise=find', 'https://hemitone.app/fretboard?exercise=find'],
		['http://www.hemitone.app/', 'https://hemitone.app/'],
		['https://www.hemitone.app/chords', 'https://hemitone.app/chords'],
		['http://hemitone.app//example.com', 'https://hemitone.app//example.com']
	])('sends %s to %s for good', (address, expected) => {
		expect(locationFor(address)).toBe(expected);
		expect(redirectToPublicAddress(new Request(address))?.status).toBe(308);
	});

	it.each(['https://hemitone.app/chords', 'http://127.0.0.1:4173/chords', 'http://localhost/'])(
		'leaves %s alone',
		(address) => {
			expect(locationFor(address)).toBeNull();
		}
	);
});
