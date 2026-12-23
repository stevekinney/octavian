import { expect, type Page } from '@playwright/test';

/** What every drill screen has in common, whatever it asks about. */

export const VIEWPORTS = [320, 768, 1280];
export const COLOR_SCHEMES = ['light', 'dark'] as const;

export const verdict = (page: Page) => page.getByText(/^\s*(Correct|Not quite)\s*$/);

export async function openSettings(page: Page) {
	await page.locator('button.settings').click();
	const drawer = page.getByRole('dialog', { name: 'Practice settings' });
	await expect(drawer).toBeVisible();
	return drawer;
}

export async function closeSettings(page: Page) {
	await page.getByRole('button', { name: 'Done', exact: true }).click();
	await expect(page.getByRole('dialog', { name: 'Practice settings' })).toBeHidden();
}

/**
 * Give the same answer until the wanted verdict comes up, going past the others. The seed in the
 * address fixes the questions, so this takes the same steps every run.
 */
export async function answerUntil(
	page: Page,
	wanted: 'Correct' | 'Not quite',
	answer: () => Promise<void>,
	next: string | RegExp
) {
	for (let attempt = 0; attempt < 12; attempt++) {
		await answer();
		await expect(verdict(page)).toBeVisible();
		const result = await verdict(page).textContent();
		if (result?.trim() === wanted) return;
		if (result?.trim() === 'Not quite') await page.getByRole('button', { name: next }).click();
		await expect(verdict(page)).toBeHidden();
	}
	throw new Error(`No "${wanted}" in twelve questions`);
}

export async function expectNoSidewaysScroll(page: Page) {
	await expect
		.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
		.toBe(true);
}

export const savedAnswers = (page: Page, drill: string): Promise<Record<string, unknown>[]> =>
	page.evaluate(
		(key) => JSON.parse(localStorage.getItem(key) ?? '[]'),
		`hemitone:answers:${drill}`
	);
