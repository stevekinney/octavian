// oxlint-disable-next-line import/default -- browser-worker-plugin.ts turns this import into a URL
import voicingWorkerUrl from './chord-voicings.worker.ts' with { type: 'file' };
import type {
	ChordShape,
	VoicingRequest,
	VoicingResponse,
	VoicingSearch
} from './chord-voicings.ts';

/** Finds shapes in a worker, a page at a time. Starting a search abandons the one before it. */
export class ShapeSearch {
	shapes = $state.raw<readonly ChordShape[]>([]);
	/** What the shapes were found for, which stays put while the next search is typed. */
	search = $state.raw<VoicingSearch | null>(null);
	busy = $state(false);
	done = $state(false);
	canceled = $state(false);
	error = $state('');
	#worker: Worker | undefined;

	start(search: VoicingSearch, onfirst?: (shape: ChordShape | undefined) => void): void {
		this.stop();
		this.search = search;
		this.busy = true;
		let first = true;
		try {
			const worker = new Worker(voicingWorkerUrl, { type: 'module' });
			this.#worker = worker;
			worker.onmessage = ({ data }: MessageEvent<VoicingResponse>) => {
				if (this.#worker !== worker) return;
				this.shapes = [...this.shapes, ...data.shapes];
				this.busy = false;
				if (data.done) this.#end(data.error);
				if (first) onfirst?.(data.shapes[0]);
				first = false;
			};
			worker.onerror = () => {
				if (this.#worker === worker) this.#end('Something went wrong. Try fewer frets.');
			};
			this.#send({ type: 'start', search });
		} catch {
			this.#end('This browser cannot search for shapes.');
		}
	}

	more(): void {
		if (!this.#worker || this.busy) return;
		this.busy = true;
		this.#send({ type: 'more' });
	}

	cancel(): void {
		this.#end('');
		this.canceled = true;
	}

	/** Forget everything, as when the name no longer reads as a chord. */
	stop(): void {
		this.#end('');
		this.shapes = [];
		this.search = null;
		this.done = false;
		this.canceled = false;
	}

	#send(request: VoicingRequest): void {
		this.#worker?.postMessage(request);
	}

	#end(error = ''): void {
		this.#worker?.terminate();
		this.#worker = undefined;
		this.busy = false;
		this.done = true;
		this.error = error;
	}
}
