import { expect, test, type Page } from './test.ts';
import {
	COLOR_SCHEMES,
	VIEWPORTS,
	answerUntil,
	closeSettings,
	expectNoSidewaysScroll,
	expectRestart,
	openSettings,
	savedAnswers,
	verdict
} from './drill.ts';

const choices = (page: Page) =>
	page.getByRole('group', { name: 'Choose the chord' }).getByRole('button');
const start = (page: Page) => page.getByRole('button', { name: 'Start', exact: true }).click();

test('plays a chord, moves on when right and compares the two when wrong', async ({ page }) => {
	await page.goto('/chord-training?seed=browser');
	await expect(choices(page)).toHaveCount(4);
	await start(page);
	await answerUntil(page, 'Correct', () => choices(page).first().click(), 'Next chord');
	await expect(verdict(page)).toBeHidden();
	await answerUntil(page, 'Not quite', () => choices(page).first().click(), 'Next chord');
	await expect(page.getByText(/, the chord$/)).toBeVisible();
	await expect(page.getByText(/, your guess$/)).toBeVisible();
	expect((await savedAnswers(page, 'chord-training')).at(-1)).toMatchObject({ correct: false });
	await page.getByRole('button', { name: 'Next chord' }).click();
	await expect(page.getByRole('button', { name: 'Play the chord again' })).toBeVisible();
});

test('the settings decide which chords can be asked and answered', async ({ page }) => {
	await page.goto('/chord-training');
	let drawer = await openSettings(page);
	await drawer.getByRole('checkbox', { name: 'Sevenths', exact: true }).check();
	await closeSettings(page);
	await expect(choices(page)).toHaveCount(11);

	drawer = await openSettings(page);
	await drawer.getByRole('checkbox', { name: 'Triads, suspended & power', exact: true }).uncheck();
	await closeSettings(page);
	await expect(choices(page)).toHaveCount(7);

	drawer = await openSettings(page);
	await drawer.getByRole('radio', { name: 'One key', exact: true }).click();
	await drawer.getByRole('checkbox', { name: 'Use seventh chords' }).check();
	await closeSettings(page);
	await expect(choices(page)).toHaveCount(7);
});

test('a set can be restarted, and a set of only the misses left', async ({ page }) => {
	await page.goto('/chord-training?seed=browser&focus=major,minor');
	await expect(choices(page)).toHaveCount(2);
	await start(page);
	await answerUntil(page, 'Not quite', () => choices(page).first().click(), 'Next chord');
	await expectRestart(page, 'chord-training', 'Question 1 of 20');
	await expect(choices(page)).toHaveCount(2);
	await page.getByRole('button', { name: 'Back to usual chords' }).click();
	await expect(choices(page)).toHaveCount(4);
	await expect(page.getByRole('button', { name: 'Play the chord again' })).toBeFocused();
});

test('nothing to ask disables Start', async ({ page }) => {
	await page.goto('/chord-training');
	const drawer = await openSettings(page);
	await drawer.getByRole('checkbox', { name: 'Triads, suspended & power', exact: true }).uncheck();
	await closeSettings(page);
	await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeDisabled();
});

for (const width of VIEWPORTS) {
	for (const colorScheme of COLOR_SCHEMES) {
		test(`fits ${width}px in ${colorScheme}, from the question to a miss`, async ({ page }) => {
			await page.setViewportSize({ width, height: 800 });
			await page.emulateMedia({ colorScheme });
			await page.goto('/chord-training?seed=browser');
			await start(page);
			await expectNoSidewaysScroll(page);
			await answerUntil(page, 'Not quite', () => choices(page).first().click(), 'Next chord');
			await expectNoSidewaysScroll(page);
		});
	}
}
