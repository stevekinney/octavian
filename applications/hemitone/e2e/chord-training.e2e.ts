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
	await expect(page.getByText(/^the answer, /)).toBeVisible();
	await expect(page.getByText(/^your guess, /)).toBeVisible();
	expect((await savedAnswers(page, 'chord-training')).at(-1)).toMatchObject({ correct: false });
	await page.getByRole('button', { name: 'Next chord' }).click();
	await expect(page.getByRole('button', { name: 'Play the chord again' })).toBeVisible();
});

test('the settings decide which chords can be asked and answered', async ({ page }) => {
	await page.goto('/chord-training');
	let drawer = await openSettings(page);
	await drawer.getByRole('button', { name: 'Sevenths', exact: true }).click();
	await closeSettings(page);
	await expect(choices(page)).toHaveCount(11);

	drawer = await openSettings(page);
	await drawer.getByRole('button', { name: 'Triads & power', exact: true }).click();
	await closeSettings(page);
	await expect(choices(page)).toHaveCount(7);

	drawer = await openSettings(page);
	await drawer.getByRole('radio', { name: 'One key', exact: true }).click();
	await drawer.getByRole('radio', { name: 'Sevenths', exact: true }).click();
	await closeSettings(page);
	await expect(choices(page)).toHaveCount(7);
});

test('draws from selected roots and octaves without duplicating the answer buttons', async ({
	page
}) => {
	await page.goto('/chord-training?seed=browser');
	const drawer = await openSettings(page);
	for (const name of ['G', '3', '4', '5']) {
		await drawer.getByRole('button', { name, exact: true }).click();
	}
	await closeSettings(page);
	await expect(choices(page)).toHaveCount(8);
	await start(page);
	await choices(page).getByText('C', { exact: true }).click();
	await expect(verdict(page)).toHaveText('Not quite');
	await page.getByRole('button', { name: 'Next chord' }).click();
	await choices(page).getByText('C', { exact: true }).click();
	await expect(verdict(page)).toHaveText('Not quite');

	expect(await savedAnswers(page, 'chord-training')).toMatchObject([
		{
			subject: '7:major',
			answer: '0:major',
			subjectNotes: [79, 83, 86],
			answerNotes: [72, 76, 79]
		},
		{ subject: '7:minor', answer: '0:major', subjectNotes: [55, 58, 62], answerNotes: [48, 52, 55] }
	]);
	await page.goto('/progress?drill=chord-training');
	await expect(page.getByRole('button', { name: 'Play G, then C', exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Play Gm, then C', exact: true })).toBeVisible();
});

test('prompts for a root or an octave when none are selected', async ({ page }) => {
	await page.goto('/chord-training');
	let drawer = await openSettings(page);
	await drawer.getByRole('button', { name: 'C', exact: true }).click();
	await closeSettings(page);
	await expect(page.getByText('Choose at least one root note', { exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeDisabled();

	drawer = await openSettings(page);
	await drawer.getByRole('button', { name: 'G', exact: true }).click();
	await drawer.getByRole('button', { name: '4', exact: true }).click();
	await closeSettings(page);
	await expect(page.getByText('Choose at least one octave', { exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeDisabled();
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
	await drawer.getByRole('button', { name: 'Triads & power', exact: true }).click();
	await closeSettings(page);
	await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeDisabled();
});

test('answer labels fit their buttons at 200% text size on a narrow phone', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 900 });
	await page.goto('/chord-training');
	await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
	await page.evaluate(() => document.fonts.ready.then(() => undefined));
	const menu = page.getByRole('button', { name: 'Navigation menu' });
	await expect(menu).toBeInViewport({ ratio: 1 });
	expect(
		await choices(page).evaluateAll((buttons) =>
			buttons.map((button) => button.scrollWidth - button.clientWidth)
		)
	).toEqual([0, 0, 0, 0]);
	expect(
		await choices(page).evaluateAll((buttons) =>
			buttons.every(
				(button) => button.getBoundingClientRect().left === buttons[0]!.getBoundingClientRect().left
			)
		)
	).toBe(true);
});

test('a long progress label wraps inside the row on desktop', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/chord-training');
	await start(page);
	const progress = page.getByText('Question 1 of 20', { exact: true }).locator('..');
	expect(
		await progress.evaluate((row) => {
			const count = row.querySelector('.count')!;
			count.append('question'.repeat(18));
			return row.scrollWidth - row.clientWidth;
		})
	).toBe(0);
});

test('inversion choices are visible and apply to the next question', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 900 });
	await page.goto('/chord-training?seed=browser');
	const drawer = await openSettings(page);
	const inversion = drawer.getByRole('radiogroup', { name: 'Inversion', exact: true });
	await expect(inversion.getByRole('radio')).toHaveCount(3);
	await expect
		.poll(() =>
			inversion.getByRole('radio').evaluateAll((radios) =>
				radios.every((radio) => {
					const bounds = radio.getBoundingClientRect();
					return bounds.right <= window.innerWidth && radio.scrollWidth <= radio.clientWidth;
				})
			)
		)
		.toBe(true);
	const firstInversion = inversion.getByRole('radio', { name: 'First', exact: true });
	await firstInversion.click();
	await expect(firstInversion).toBeChecked();
	await closeSettings(page);
	await start(page);
	await expect(choices(page).first()).toHaveAccessibleName('C major triad, first inversion');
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
