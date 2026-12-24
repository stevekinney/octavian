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

const TWO_NOTES = '/ear-training?seed=browser&focus=0,2';
const keyboard = (page: Page) => page.getByRole('group', { name: 'Piano keyboard' });
const press = (page: Page, note: string) => () =>
	keyboard(page).getByRole('button', { name: note, exact: true }).click();
const start = (page: Page) => page.getByRole('button', { name: 'Start', exact: true }).click();

test('a right answer moves on by itself', async ({ page }) => {
	await page.goto(TWO_NOTES);
	await start(page);
	await answerUntil(page, 'Correct', press(page, 'C'), 'Next note');
	await expect(page.getByRole('button', { name: 'Next note' })).toHaveCount(0);
	await expect(verdict(page)).toBeHidden();
	await expect(page.getByRole('button', { name: 'Play the note again' })).toBeEnabled();
});

test('a miss waits, with both notes to compare, until Next', async ({ page }) => {
	await page.goto(TWO_NOTES);
	await start(page);
	await answerUntil(page, 'Not quite', press(page, 'C'), 'Next note');

	await expect(page.getByRole('button', { name: 'Play the right note' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Play your guess' })).toBeVisible();
	await expect(keyboard(page).getByRole('button', { name: 'C, your guess' })).toBeVisible();
	await expect(keyboard(page).getByRole('button', { name: 'D, the answer' })).toBeVisible();
	const next = page.getByRole('button', { name: 'Next note' });
	await expect(next).toBeFocused();
	await page.getByRole('button', { name: 'Hear the steps' }).click();
	// Longer than a right answer stays up: a miss must still be here.
	await page.waitForTimeout(2000);
	await expect(verdict(page)).toHaveText('Not quite');
	await next.press('Enter');
	await expect(verdict(page)).toBeHidden();
});

test('finishing a set shows the score, the mix-ups and a set of only those notes', async ({
	page
}) => {
	await page.goto(TWO_NOTES);
	await start(page);
	await answerUntil(page, 'Not quite', press(page, 'C'), 'Next note');
	await page.getByRole('button', { name: 'Finish set' }).click();

	await expect(page.getByText('Set finished')).toBeVisible();
	await expect(page.getByRole('heading', { name: 'What you mixed up' })).toBeVisible();
	await page.getByRole('button', { name: /^Play D.*then C/ }).click();
	await page.getByRole('button', { name: /^Practice these 2 notes$/ }).click();
	await expect(page.getByRole('button', { name: 'Play the note again' })).toBeVisible();
	await expect(keyboard(page).getByRole('button', { name: 'E', exact: true })).toHaveAttribute(
		'aria-disabled',
		'true'
	);
});

test('a set can be restarted part-way', async ({ page }) => {
	await page.goto(TWO_NOTES);
	await start(page);
	await answerUntil(page, 'Not quite', press(page, 'C'), 'Next note');
	await expectRestart(page, 'ear-training', 'Question 1 of 20');
	await expect(page.getByRole('button', { name: 'Play the note again' })).toBeFocused();
});

test('a set of only the misses leads back to the usual notes', async ({ page }) => {
	await page.goto(TWO_NOTES);
	const back = page.getByRole('button', { name: 'Back to usual notes' });
	const summary = page.locator('button.settings');
	await expect(summary).toContainText('Notes you mixed up');
	await start(page);
	await answerUntil(page, 'Not quite', press(page, 'C'), 'Next note');
	await back.click();
	await expect(summary).toContainText('Chromatic, octave 4, 12 notes');
	await expect(back).toHaveCount(0);
	await expect(page.getByText('Question 1 of 20', { exact: true })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Play the note again' })).toBeFocused();
});

test('settings open in a drawer, keep the focus, and survive a reload', async ({ page }) => {
	await page.goto('/ear-training');
	const summary = page.locator('button.settings');
	await expect(summary).toContainText('Chromatic');

	const drawer = await openSettings(page);
	await drawer.getByLabel('Key', { exact: true }).selectOption('D');
	await drawer.getByLabel('Mode', { exact: true }).selectOption('dorian');
	const notes = drawer.getByRole('group', { name: 'Notes to practice' });
	await expect(notes.getByRole('button', { pressed: true })).toHaveCount(7);
	await closeSettings(page);
	await expect(summary).toBeFocused();
	await expect(summary).toContainText('D dorian');

	await page.reload();
	await expect(summary).toContainText('D dorian');
});

test('saves each answer in this browser and sends nothing anywhere', async ({ page }) => {
	const outside: string[] = [];
	page.on('request', (request) => {
		const { hostname, protocol } = new URL(request.url());
		if (protocol.startsWith('http') && hostname !== '127.0.0.1') outside.push(request.url());
	});
	await page.goto(TWO_NOTES);
	await start(page);
	await answerUntil(page, 'Not quite', press(page, 'C'), 'Next note');
	const answers = await savedAnswers(page, 'ear-training');
	expect(answers.at(-1)).toMatchObject({ subject: '2', answer: '0', correct: false });
	expect(outside).toEqual([]);
});

test('the same seed asks the same questions, and a new one starts over', async ({ page }) => {
	const asked = async (seed: string) => {
		await page.goto(`/ear-training?seed=${seed}`);
		await page.evaluate(() => localStorage.removeItem('hemitone:answers:ear-training'));
		await start(page);
		for (let index = 0; index < 4; index++) {
			await press(page, 'C')();
			await expect(verdict(page)).toBeVisible();
			const next = page.getByRole('button', { name: 'Next note' });
			if (await next.isVisible()) await next.click();
			await expect(verdict(page)).toBeHidden();
		}
		return (await savedAnswers(page, 'ear-training')).map((answer) => answer.subject);
	};
	const first = await asked('one');
	expect(await asked('one')).toEqual(first);
	expect(await asked('two')).not.toEqual(first);
});

for (const width of VIEWPORTS) {
	for (const colorScheme of COLOR_SCHEMES) {
		test(`fits ${width}px in ${colorScheme}, from the question to a miss`, async ({ page }) => {
			await page.setViewportSize({ width, height: 800 });
			await page.emulateMedia({ colorScheme });
			await page.goto(TWO_NOTES);
			await start(page);
			await expectNoSidewaysScroll(page);
			await answerUntil(page, 'Not quite', press(page, 'C'), 'Next note');
			await expectNoSidewaysScroll(page);
		});
	}
}

test('the settings slide in from the edge of the screen', async ({ page }) => {
	await page.goto('/ear-training');
	const lefts = page.evaluate(
		() =>
			new Promise<number[]>((resolve) => {
				const seen: number[] = [];
				const sample = () => {
					const panel = document.querySelector('.cinder-drawer__panel');
					if (panel) seen.push(panel.getBoundingClientRect().left);
					if (panel && getComputedStyle(panel).translate === 'none') resolve(seen);
					else requestAnimationFrame(sample);
				};
				sample();
			})
	);
	await openSettings(page);
	const [first, ...rest] = await lefts;
	// It starts off the screen and only ever moves towards its resting place.
	expect(first).toBeGreaterThanOrEqual(page.viewportSize()!.width);
	expect(rest).toEqual(rest.toSorted((a, b) => b - a));
});
