import { expect, test, type Page } from '@playwright/test';
import {
	COLOR_SCHEMES,
	VIEWPORTS,
	answerUntil,
	closeSettings,
	expectNoSidewaysScroll,
	openSettings
} from './drill.ts';

const TWO_KEYS = '/key-signatures?seed=browser&focus=C,G';
const answers = (page: Page) => page.getByRole('group', { name: 'Major keys' });
const press = (page: Page, key: string) => () =>
	answers(page)
		.getByRole('button', { name: `${key} major`, exact: true })
		.click();

test('a missed card flips to the answer, flips back, and waits', async ({ page }) => {
	await page.goto('/key-signatures?seed=browser&focus=G,D');
	await expect(page.getByText('Which major key is this?')).toBeVisible();
	await press(page, 'C')();
	await expect(page.getByText('Not quite', { exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Next card' })).toBeFocused();

	await page.getByRole('button', { name: 'Flip the card' }).click();
	const back = page.getByRole('button', { name: 'Flip back to the answer' });
	await expect(back).toBeFocused();
	await expect(page.getByText('Which major key is this?')).toHaveCount(0);
	await back.click();
	await expect(page.getByRole('button', { name: 'Next card' })).toBeFocused();
});

test('a right card is dealt away by itself, and the deck ends with the ones missed', async ({
	page
}) => {
	await page.goto(TWO_KEYS);
	await answerUntil(page, 'Correct', press(page, 'C'), /Next card|See your score/);
	// Two cards: C was right, and the other was, or will be, answered C as well.
	const finished = page.getByText('Deck finished');
	await expect(finished.or(page.getByText('Which major key is this?')).first()).toBeVisible();
	if (!(await finished.isVisible())) {
		await press(page, 'C')();
		await page.getByRole('button', { name: 'See your score' }).click();
	}
	await expect(finished).toBeVisible();
	await page.getByRole('button', { name: 'Practice the card you missed' }).click();
	await expect(page.getByText('Which major key is this?')).toBeVisible();
});

test('the clef can be changed, and only then does the summary say so', async ({ page }) => {
	await page.goto(TWO_KEYS);
	await expect(page.getByRole('img', { name: /treble/i })).toBeVisible();
	const drawer = await openSettings(page);
	await drawer.getByRole('radio', { name: 'Bass', exact: true }).click();
	await closeSettings(page);
	await expect(page.locator('button.settings')).toContainText(/bass/i);
});

test('home goes to ear training and keeps the seed', async ({ page }) => {
	await page.goto('/?seed=route-test');
	await expect(page).toHaveURL('/ear-training?seed=route-test');
});

for (const width of VIEWPORTS) {
	for (const colorScheme of COLOR_SCHEMES) {
		test(`fits ${width}px in ${colorScheme}, on both sides of the card`, async ({ page }) => {
			await page.setViewportSize({ width, height: 800 });
			await page.emulateMedia({ colorScheme });
			await page.goto('/key-signatures?seed=browser&focus=C%23,Cb');
			await expect(page.getByText('Which major key is this?')).toBeVisible();
			await expectNoSidewaysScroll(page);
			await press(page, 'C')();
			await expect(page.getByRole('button', { name: 'Next card' })).toBeVisible();
			await expectNoSidewaysScroll(page);
		});
	}
}
