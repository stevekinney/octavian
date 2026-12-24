import { MediaQuery } from 'svelte/reactivity';

/**
 * The same two conditions as the "phone" rules in the styles: a phone held upright, and any screen
 * too short to stack a question on its answers. Read them after mounting, since a server cannot
 * know them.
 */
export const uprightPhone = new MediaQuery('(max-width: 640px) and (orientation: portrait)', false);
export const shortScreen = new MediaQuery(
	'(max-height: 560px) and (orientation: landscape)',
	false
);
