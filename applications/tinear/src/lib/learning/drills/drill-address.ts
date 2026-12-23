/** What a drill's address can carry: `?seed=` repeats a set, `?focus=` narrows it. */
export type DrillAddress = { readonly seed: string | null; readonly focus: readonly string[] };

export function readDrillAddress(url: URL): DrillAddress {
	return {
		seed: url.searchParams.get('seed') || null,
		focus: (url.searchParams.get('focus') ?? '').split(',').filter(Boolean)
	};
}

/** A link that practices only the given subjects. */
export function focusAddress(path: string, subjects: readonly string[]): string {
	return `${path}?focus=${subjects.map(encodeURIComponent).join(',')}`;
}

/** The numbers in a focus list that name one of the twelve notes. */
export function focusPitchClasses(focus: readonly string[]): number[] {
	const notes = focus
		.filter((entry) => /^\d+$/.test(entry))
		.map(Number)
		.filter((note) => note < 12);
	return [...new Set(notes)].toSorted((a, b) => a - b);
}
