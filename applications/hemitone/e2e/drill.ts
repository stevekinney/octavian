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

/** Restart part-way, after a miss: the count goes back to one, nothing is lost from the answers or the focus. */
export async function expectRestart(page: Page, drill: string, first: string) {
	const answered = (await savedAnswers(page, drill)).length;
	// After a miss the focus moves to this button a moment later, and would take the key press.
	await expect(page.getByRole('button', { name: /^Next (note|chord|card)$/ })).toBeFocused();
	await page.getByRole('button', { name: 'Restart set' }).press('Enter');
	await expect(page.getByText(first, { exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Restart set' })).toHaveCount(0);
	expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);
	expect(await savedAnswers(page, drill)).toHaveLength(answered);
	expect(await page.evaluate(() => localStorage.getItem('hemitone:sets'))).toBeNull();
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
