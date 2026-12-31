import { describe, expect, it } from 'bun:test';
import type { AnswerRecord } from './learning/drills/index.ts';
import { describeProgress, drillFrom, listOf, splitSummary, subjectName } from './progress.ts';

function answer(subject: string, given = subject): AnswerRecord {
	return {
		at: 1,
		responseTime: 900,
		subject,
		answer: given,
		correct: subject === given,
		subjectNotes: [60],
		answerNotes: [61]
	};
}

describe('describeProgress', () => {
	it('names the weakest notes, weakest first, and links to practicing them', () => {
		const progress = describeProgress('ear-training', [
			answer('10', '9'),
			answer('4', '7'),
			answer('4'),
			answer('7', '2'),
			answer('7'),
			answer('7'),
			answer('0')
		]);
		expect(progress.headline).toBe('A♯, E and G need the most work');
		expect(progress.detail).toBe('Share correct in your last 7 answers');
		expect(progress.practice).toEqual({
			label: 'Practice these 3 notes',
			href: '/ear-training?focus=10,4,7'
		});
		expect(progress.bars).toHaveLength(12);
		expect(progress.bars[4]).toMatchObject({ name: 'E', percent: 50, total: 2, weakness: 1 });
		expect(progress.bars[1]).toMatchObject({ name: 'C♯', percent: null, weakness: null });
	});

	it('brings what a lone weak note was mistaken for', () => {
		const progress = describeProgress('fretboard', [answer('4', '5'), answer('4', '5')]);
		expect(progress.headline).toBe('E needs the most work');
		expect(progress.practice?.href).toBe('/fretboard?focus=4,5');
		expect(progress.mixUps[0]?.count).toBe(2);
	});

	it('has nothing to practice when nothing was missed', () => {
		const progress = describeProgress('key-signatures', [answer('Bb')]);
		expect(progress.headline).toBe('Every key right so far');
		expect(progress.practice).toBeNull();
		expect(progress.bars).toHaveLength(15);
	});

	it('draws only the chords that have come up', () => {
		const progress = describeProgress('chord-training', [
			answer('minor', 'major'),
			answer('major')
		]);
		expect(progress.bars.map((bar) => bar.name)).toEqual(['Major', 'Minor']);
	});

	it('leaves long chord names to the chart', () => {
		const headline = (...answers: AnswerRecord[]) =>
			describeProgress('chord-training', answers).headline;
		expect(headline(answer('minor', 'major'), answer('major', 'minor'))).toBe(
			'Your weakest chords'
		);
		expect(headline(answer('minor', 'major'))).toBe('Your weakest chord');
	});
});

describe('words', () => {
	it('names subjects from every drill, and leaves unknown ones as they are', () => {
		expect([
			subjectName('ear-training', '3'),
			subjectName('key-signatures', 'Bb'),
			subjectName('fretboard', 'x')
		]).toEqual(['D♯', 'B♭', 'x']);
	});

	it('splits a saved set into what was practiced and how', () => {
		expect(splitSummary('Chromatic, octave 4, 12 notes')).toEqual({
			scope: 'Chromatic',
			settings: ['Octave 4', '12 notes']
		});
		expect(splitSummary('Major keys')).toEqual({ scope: 'Major keys', settings: [] });
	});

	it('joins a list', () => {
		expect([listOf([]), listOf(['E']), listOf(['E', 'G'])]).toEqual(['', 'E', 'E and G']);
	});

	it('reads the drill from the address', () => {
		const at = (search: string) => drillFrom(new URL(`http://localhost/progress${search}`));
		expect([at(''), at('?drill=fretboard'), at('?drill=toString')]).toEqual([
			'ear-training',
			'fretboard',
			'ear-training'
		]);
	});
});
