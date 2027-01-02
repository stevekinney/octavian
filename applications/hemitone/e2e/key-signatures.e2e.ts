import { expect, test, type Page } from './test.ts';
import {
	COLOR_SCHEMES,
	VIEWPORTS,
	answerUntil,
	closeSettings,
	expectNoSidewaysScroll,
	expectRestart,
	openSettings
} from './drill.ts';

const TWO_KEYS = '/key-signatures?seed=browser&focus=C,G';
const answers = (page: Page) => page.getByRole('group', { name: 'Major keys' });
const press = (page: Page, key: string) => () =>
	answers(page)
		.getByRole('button', { name: `${key} major`, exact: true })
		.click();

for (const key of ['Enter', 'Space']) {
	test(`arrow keys move between answers and ${key} submits the focused answer`, async ({
		page
	}) => {
		await page.goto('/key-signatures?seed=browser&focus=G,D');
		const choices = answers(page).getByRole('button');
		await choices.nth(6).focus();
		await page.keyboard.press('ArrowRight');
		const middle = answers(page).getByRole('button', { name: 'C major', exact: true });
		await expect(middle).toBeFocused();
		await expect(page.getByText('Not quite', { exact: true })).toHaveCount(0);
		await expect(page.getByText('Which major key is this?')).toBeVisible();

		await page.keyboard.press(key);
		await expect(page.getByText('Not quite', { exact: true })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Next card' })).toBeFocused();
		await expect(answers(page).getByRole('button', { name: 'C major, your guess' })).toBeVisible();
		await expect(answers(page).getByRole('button', { name: / major, the answer$/ })).toHaveCount(1);
	});
}

test('a missed card turns over to the answer and waits', async ({ page }) => {
	await page.goto('/key-signatures?seed=browser&focus=G,D');
	await expect(page.getByText('Which major key is this?')).toBeVisible();
	await press(page, 'C')();
	await expect(page.getByText('Not quite', { exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Next card' })).toBeFocused();

	await expect(page.getByRole('img', { name: /The key note, .* is marked/ })).toBeVisible();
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

test('a deck can be restarted, and a deck of only the misses left', async ({ page }) => {
	await page.goto('/key-signatures?seed=browser&focus=G,D');
	await press(page, 'C')();
	await expectRestart(page, 'key-signatures', 'Card 1 of 2');
	await expect(page.getByText('Which major key is this?')).toBeVisible();
	await page.getByRole('button', { name: 'Back to all 15 keys' }).click();
	await expect(page.getByText('Card 1 of 15', { exact: true })).toBeVisible();
	await expect(page.locator('button.settings')).toContainText('Major keys');
	await expect(page.getByRole('button', { name: 'Back to all 15 keys' })).toHaveCount(0);
});

test('the clef can be changed, and only then does the summary say so', async ({ page }) => {
	await page.goto(TWO_KEYS);
	await expect(page.getByRole('img', { name: /treble/i })).toBeVisible();
	const drawer = await openSettings(page);
	await drawer.getByRole('radio', { name: 'Bass', exact: true }).click();
	await closeSettings(page);
	await expect(page.locator('button.settings')).toContainText(/bass/i);
});

for (const size of [
	{ width: 320, height: 568, last: 'A' },
	{ width: 375, height: 667, last: 'A♭' }
]) {
	test(`shows keys to press under the card at ${size.width} by ${size.height}`, async ({
		page
	}) => {
		await page.setViewportSize(size);
		await page.goto('/key-signatures?seed=browser');
		await expect(page.getByText('Which major key is this?')).toBeInViewport({ ratio: 1 });
		await expect(answers(page).getByText(size.last, { exact: true })).toBeInViewport({ ratio: 1 });
	});
}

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
