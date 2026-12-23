import { expect, test, type Page } from '@playwright/test';

const PAGES = [
	['Ear training', '/ear-training'],
	['Chord training', '/chord-training'],
	['Key signatures', '/key-signatures'],
	['Fretboard', '/fretboard'],
	['Chord finder', '/chords'],
	['Progress', '/progress']
] as const;

const navigation = (page: Page) => page.getByRole('navigation', { name: /^Primary/ }).first();
// The open phone menu sits outside the bar, so links are looked up on the whole page.
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });

test('the menu opens, and Escape closes it and gives the focus back', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 667 });
	await page.goto('/ear-training');
	const toggle = navigation(page).getByRole('button', { name: 'Navigation menu' });
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await expect(link(page, 'Fretboard')).toBeHidden();
	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await expect(link(page, 'Fretboard')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await expect(toggle).toBeFocused();
});

test('the menu closes when a page is chosen', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 667 });
	await page.goto('/ear-training');
	const toggle = navigation(page).getByRole('button', { name: 'Navigation menu' });
	await toggle.click();
	await link(page, 'Key signatures').click();
	await expect(page).toHaveURL(/\/key-signatures$/);
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('every page is one link away, names itself, and has its own sharing details', async ({
	page
}) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/ear-training');
	await expect(link(page, 'Tin Ear')).toBeVisible();
	for (const [name, path] of PAGES) {
		await link(page, name).click();
		await expect(page).toHaveURL(path);
		await expect(link(page, name)).toHaveAttribute('aria-current', 'page');
		await expect(page).toHaveTitle(new RegExp(name));
		await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
		await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
	}
	expect(errors).toEqual([]);
});
