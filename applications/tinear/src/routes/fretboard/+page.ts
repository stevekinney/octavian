import { exerciseFrom } from '../../lib/fretboard-training.ts';
import { readDrillAddress } from '../../lib/learning/drills/drill-address.ts';

export const load = ({ url }: { url: URL }) => ({
	...readDrillAddress(url),
	exercise: exerciseFrom(url)
});
