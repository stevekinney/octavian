import { sameTuning } from './fretboard.ts';
import {
	createSavedTuning,
	readSavedTunings,
	removeSavedTuning,
	updateSavedTuning,
	type SavedTuning,
	type TuningStorageResult
} from './tuning-storage.ts';

/**
 * The tunings kept in this browser. One belongs to each page, so its summary or filter can say a
 * saved name while the controls that edit it are closed.
 */
export class SavedTunings {
	items = $state.raw<readonly SavedTuning[]>([]);
	/** The saved tuning picked last. Retuning a string from it offers to update it. */
	base = $state<string>();
	message = $state('');

	load(): void {
		const result = readSavedTunings();
		if (result.ok) this.items = result.value;
		else this.message = result.error;
	}
	matching(tuning: readonly number[]): SavedTuning | undefined {
		return this.items.find((entry) => sameTuning(entry.notes, tuning));
	}
	save(name: string, tuning: readonly number[]): boolean {
		return this.#keep(createSavedTuning(name, tuning), (saved) => (this.base = saved.id));
	}
	update({ id, name }: SavedTuning, tuning: readonly number[]): boolean {
		return this.#keep(updateSavedTuning(id, name, tuning));
	}
	remove(id: string): boolean {
		return this.#keep(removeSavedTuning(id), () => (this.base = undefined));
	}
	#keep<T>(result: TuningStorageResult<T>, after?: (value: T) => void): boolean {
		this.message = result.ok ? '' : result.error;
		if (result.ok) {
			after?.(result.value);
			this.load();
		}
		return result.ok;
	}
}
