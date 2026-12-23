import { describe, expect, it } from 'bun:test';
import { render, screen } from '@testing-library/svelte';
import NoteStaff from './note-staff.svelte';

const part = (name: string) => document.querySelectorAll(`[data-part="${name}"]`);

describe('NoteStaff', () => {
	it('is drawn as soon as it renders, under its own label', () => {
		render(NoteStaff, { clef: 'treble', signature: 'C', noteKey: 'e/4', label: 'The note' });

		expect(screen.getByRole('img', { name: 'The note' }).querySelector('svg')).not.toBeNull();
		expect(part('note')).toHaveLength(1);
		expect(part('signature')).toHaveLength(0);
		expect(part('ledger')).toHaveLength(0);
	});

	it('draws the key signature, the accidental and the ledger lines', () => {
		render(NoteStaff, { clef: 'bass', signature: 'D', noteKey: 'c/2', label: 'The note' });

		expect(part('signature')).toHaveLength(2);
		expect(part('natural')).toHaveLength(1);
		expect(part('ledger')).toHaveLength(2);
	});
});
