import { describe, expect, it } from 'bun:test';
import { isRecord, loadJSON, localStorageOrNull, removeKey, saveJSON } from './persistence.ts';

/** A small stored shape, standing in for whatever a caller keeps. */
type Tally = { correct: number };
const EMPTY_TALLY: Tally = { correct: 0 };
const isTally = (value: unknown): value is Tally =>
	isRecord(value) && typeof value.correct === 'number';

/** A minimal in-memory Storage stand-in for unit tests. */
function createMockStorage(initial: Record<string, string> = {}): Storage {
	const map = new Map(Object.entries(initial));
	return {
		get length() {
			return map.size;
		},
		clear: () => map.clear(),
		getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
		key: (index: number) => [...map.keys()][index] ?? null,
		removeItem: (key: string) => void map.delete(key),
		setItem: (key: string, value: string) => void map.set(key, value)
	} satisfies Storage;
}

/** A Storage whose methods all throw, simulating a locked-down browser. */
function createThrowingStorage(): Storage {
	const fail = () => {
		throw new DOMException('blocked');
	};
	return {
		length: 0,
		clear: fail,
		getItem: fail,
		key: fail,
		removeItem: fail,
		setItem: fail
	} as unknown as Storage;
}

describe('loadJSON', () => {
	it('returns the fallback when storage is null (server)', () => {
		expect(loadJSON(null, 'k', EMPTY_TALLY, isTally)).toEqual(EMPTY_TALLY);
	});

	it('returns the fallback when the key is missing', () => {
		const storage = createMockStorage();
		expect(loadJSON(storage, 'missing', EMPTY_TALLY, isTally)).toEqual(EMPTY_TALLY);
	});

	it('returns a validated stored value', () => {
		const stored = { correct: 3 };
		const storage = createMockStorage({ score: JSON.stringify(stored) });
		expect(loadJSON(storage, 'score', EMPTY_TALLY, isTally)).toEqual(stored);
	});

	it('falls back on malformed JSON', () => {
		const storage = createMockStorage({ score: '{ not json' });
		expect(loadJSON(storage, 'score', EMPTY_TALLY, isTally)).toEqual(EMPTY_TALLY);
	});

	it('falls back when the parsed value fails validation', () => {
		const storage = createMockStorage({ score: JSON.stringify({ correct: 'no' }) });
		expect(loadJSON(storage, 'score', EMPTY_TALLY, isTally)).toEqual(EMPTY_TALLY);
	});

	it('falls back when getItem throws', () => {
		expect(loadJSON(createThrowingStorage(), 'score', EMPTY_TALLY, isTally)).toEqual(EMPTY_TALLY);
	});
});

describe('saveJSON', () => {
	it('writes a serialized value that round-trips through loadJSON', () => {
		const storage = createMockStorage();
		const score = { correct: 1 };
		saveJSON(storage, 'score', score);
		expect(loadJSON(storage, 'score', EMPTY_TALLY, isTally)).toEqual(score);
	});

	it('no-ops when storage is null', () => {
		expect(() => saveJSON(null, 'score', EMPTY_TALLY)).not.toThrow();
	});

	it('swallows storage errors', () => {
		expect(() => saveJSON(createThrowingStorage(), 'score', EMPTY_TALLY)).not.toThrow();
	});
});

describe('removeKey', () => {
	it('deletes a stored key', () => {
		const storage = createMockStorage({ score: '{}' });
		removeKey(storage, 'score');
		expect(storage.getItem('score')).toBeNull();
	});

	it('no-ops on null storage and swallows errors', () => {
		expect(() => removeKey(null, 'score')).not.toThrow();
		expect(() => removeKey(createThrowingStorage(), 'score')).not.toThrow();
	});
});

describe('localStorageOrNull', () => {
	it('returns null on the server', () => {
		expect(localStorageOrNull()).toBeNull();
	});
});
