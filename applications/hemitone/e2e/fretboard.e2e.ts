import { expect, test, type Page } from './test.ts';
import {
	COLOR_SCHEMES,
	VIEWPORTS,
	closeSettings,
	expectNoSidewaysScroll,
	expectRestart,
	openSettings,
	savedAnswers,
	verdict
} from './drill.ts';

const NAMES = ['C', 'C', 'D', 'D', 'E', 'F', 'F', 'G', 'G', 'A', 'A', 'B'];
const SHARPS = [1, 3, 6, 8, 10];
const STANDARD = [40, 45, 50, 55, 59, 64];

const fretboard = (page: Page) => page.getByRole('grid', { name: 'Guitar fretboard' });
const fret = (page: Page, string: number, number: number) =>
	fretboard(page).getByRole('gridcell', { name: `String ${string} fret ${number}`, exact: true });
const pad = (page: Page) => page.getByRole('group', { name: 'Name the marked note' });
const marks = (page: Page, kind: string) => fretboard(page).locator(`[data-mark="${kind}"]`);

async function markedNote(page: Page): Promise<number> {
	await expect(marks(page, 'note')).toHaveCount(1);
	const [string, number] = (await marks(page, 'note').getAttribute('data-position'))!
		.split('-')
		.map(Number);
	return (STANDARD[string!]! + number!) % 12;
}
/** The button for a note: "C", or "C sharp or D flat". */
const noteButton = (page: Page, note: number) =>
	pad(page).getByRole('button', {
		name: SHARPS.includes(note) ? new RegExp(`^${NAMES[note]} sharp`) : NAMES[note]!,
		exact: !SHARPS.includes(note)
	});

test('naming the marked note: right moves on, wrong marks both places and waits', async ({
	page
}) => {
	await page.goto('/fretboard?seed=browser');
	await noteButton(page, await markedNote(page)).click();
	await expect(verdict(page)).toHaveText('Correct');
	await expect(verdict(page)).toBeHidden();

	await noteButton(page, ((await markedNote(page)) + 1) % 12).click();
	await expect(verdict(page)).toHaveText('Not quite');
	await expect(marks(page, 'note')).toHaveCount(1);
	await expect(marks(page, 'guess')).toHaveCount(1);
	const answers = await savedAnswers(page, 'fretboard');
	expect(answers.map((answer) => answer.correct)).toEqual([true, false]);
	await expect(page.getByRole('button', { name: 'Next note' })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(verdict(page)).toBeHidden();
	await expect(page.getByRole('region', { name: 'Question' })).toBeFocused();
	await expect(noteButton(page, 1)).toHaveAttribute('aria-keyshortcuts', 'Shift+C');
});

test('finding a note takes it in any octave and then shows every place', async ({ page }) => {
	await page.goto('/fretboard?exercise=find&seed=browser&focus=4');
	await expect(page.locator('.target')).toHaveText('E');
	await fret(page, 5, 7).click();
	await expect(verdict(page)).toHaveText('Correct');
	await expect(marks(page, 'place')).not.toHaveCount(0);
	await expect(page.getByText(/^the answer, in \d+ places$/)).toBeVisible();
	await expect(verdict(page)).toBeHidden();
	await fret(page, 6, 1).click();
	await expect(verdict(page)).toHaveText('Not quite');
	await expect(marks(page, 'guess')).toHaveCount(1);
});

test('a set can be restarted, and the usual notes survive a change of exercise', async ({
	page
}) => {
	await page.goto('/fretboard?exercise=find&seed=browser&focus=4');
	await fret(page, 6, 1).click();
	await expect(verdict(page)).toHaveText('Not quite');
	await expectRestart(page, 'fretboard', 'Question 1 of 20');
	await page.getByRole('link', { name: 'Name the note' }).click();
	await expect(page.locator('button.settings')).toContainText('Notes you mixed up');
	await page.getByRole('button', { name: 'Back to usual notes' }).click();
	await expect(page.locator('button.settings')).toContainText('Chromatic');
});

test('on a phone, a miss shows the guess and every place at once', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/fretboard?exercise=find&seed=browser&focus=4');
	await fret(page, 6, 1).click();
	await expect(verdict(page)).toHaveText('Not quite');
	await expect(marks(page, 'place')).not.toHaveCount(0);
	const neck = page.locator('.fretboard-scroll');
	await expect
		.poll(() =>
			neck.evaluate((node) => {
				const { top, bottom } = node.getBoundingClientRect();
				return [...node.querySelectorAll('[data-mark] .mark')].filter((mark) => {
					const box = mark.getBoundingClientRect();
					return box.top < top || box.bottom > bottom;
				}).length;
			})
		)
		.toBe(0);
});

for (const width of [390, 1280])
	test(`reading a note asks with a staff at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await page.goto('/fretboard?exercise=read&seed=browser&focus=4');
		const staff = page.getByRole('img', { name: /^The note to find: E/ });
		await expect(staff.locator('svg')).toBeVisible();
		await fret(page, 6, 0).click();
		await expect(verdict(page)).toHaveText('Correct');
	});

for (const width of [390, 1280])
	test(`a misread note stays on its staff at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await page.goto('/fretboard?exercise=read&seed=browser&focus=4');
		await fret(page, 6, 1).click();
		await expect(verdict(page)).toHaveText('Not quite');
		const staff = page.getByRole('img', { name: /^The note you read: E/ });
		await expect(staff.locator('svg')).toBeVisible();
		await page.getByRole('button', { name: 'Next note' }).click();
		await expect(staff).toBeHidden();
	});

test('the staff arrives with its question, not after another download', async ({ page }) => {
	// Note what the staff holds at the moment it is first on the page, however slow the machine.
	await page.addInitScript(() => {
		const observer = new MutationObserver(() => {
			const staff = document.querySelector('[aria-label^="The note to find"]');
			if (!staff) return;
			observer.disconnect();
			Object.assign(window, { drawnOnArrival: staff.querySelector('svg') !== null });
		});
		observer.observe(document, { childList: true, subtree: true });
	});
	await page.goto('/fretboard?exercise=read&seed=browser&focus=4');
	await expect
		.poll(() => page.evaluate(() => (window as { drawnOnArrival?: boolean }).drawnOnArrival))
		.toBe(true);
});

test('the exercises are links', async ({ page }) => {
	await page.goto('/fretboard');
	const exercises = page.getByRole('navigation', { name: 'Exercise' });
	await exercises.getByRole('link', { name: 'Find the note' }).click();
	await expect(page).toHaveURL('/fretboard?exercise=find');
	await expect(exercises.getByRole('link', { name: 'Find the note' })).toHaveAttribute(
		'aria-current',
		'page'
	);
	await expect(page.locator('.target')).toBeVisible();
});

test('the settings pick the strings, frets and notes that are asked', async ({ page }) => {
	await page.goto('/fretboard?seed=browser');
	let drawer = await openSettings(page);
	for (const string of ['String 1', 'String 2', 'String 3', 'String 4', 'String 5'])
		await drawer.getByRole('checkbox', { name: new RegExp(`^${string},`) }).uncheck();
	await drawer.getByRole('slider', { name: 'Highest fret' }).press('Home');
	await closeSettings(page);
	// The open question keeps the settings it was asked with. After it, one place is left: the open
	// sixth string.
	await noteButton(page, await markedNote(page)).click();
	await expect(verdict(page)).toHaveText('Correct');
	await expect(verdict(page)).toBeHidden();
	await expect(marks(page, 'note')).toHaveAttribute('data-position', '0-0');

	drawer = await openSettings(page);
	await drawer.getByRole('checkbox', { name: /^String 6,/ }).uncheck();
	await expect(drawer.getByRole('status')).toContainText(/string/i);
});

test('tunes one string at a time, and saves, updates and removes a tuning', async ({ page }) => {
	await page.goto('/fretboard');
	await expect(fretboard(page).getByRole('gridcell')).toHaveCount(6 * 23);
	const summary = page.locator('button.settings');
	await expect(summary).not.toContainText('Standard');
	let drawer = await openSettings(page);
	const tuning = drawer.getByLabel('Tuning', { exact: true });
	const lowest = (note: string) => drawer.getByRole('checkbox', { name: `String 6, ${note}` });
	await drawer.getByRole('button', { name: 'Tune string 6 down' }).click();
	await expect(tuning).toHaveValue('custom');
	await expect(lowest('E♭2')).toBeChecked();
	await drawer.getByRole('button', { name: 'Tune string 6 down' }).click();
	await expect(tuning).toHaveValue('dropD');
	await expect(lowest('D2')).toBeChecked();
	await drawer.getByRole('button', { name: 'Tune string 6 down' }).click();
	await drawer.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(drawer.getByText('Enter a name for this tuning.')).toBeVisible();
	await drawer.getByLabel('Name it to keep it').fill('Porch');
	await drawer.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(tuning).toBeFocused();
	await closeSettings(page);
	await expect(summary).toContainText('Porch');

	await page.reload();
	drawer = await openSettings(page);
	await tuning.selectOption({ label: 'Porch' });
	await expect(lowest('C♯2')).toBeChecked();
	await drawer.getByRole('button', { name: 'Tune string 1 up' }).click();
	await drawer.getByRole('button', { name: 'Update Porch' }).click();
	await expect(drawer.getByRole('checkbox', { name: 'String 1, F4' })).toBeChecked();
	await drawer.getByRole('button', { name: 'Remove Porch' }).click();
	await expect(tuning).toHaveValue('custom');
	await expect(tuning.locator('option', { hasText: 'Porch' })).toHaveCount(0);
});

test('plays a bass, and adds a lower string to it', async ({ page }) => {
	await page.goto('/fretboard?exercise=read&seed=browser');
	const drawer = await openSettings(page);
	await drawer.getByLabel('Tuning', { exact: true }).selectOption('bass');
	await expect(drawer.getByRole('checkbox')).toHaveCount(4);
	await expect(drawer.getByRole('checkbox', { name: 'String 4, E1' })).toBeChecked();
	await drawer.getByRole('button', { name: 'Add low string' }).click();
	await expect(drawer.getByRole('checkbox', { name: 'String 5, B0' })).toBeChecked();
	await drawer.getByRole('button', { name: 'Remove low string' }).click();
	await closeSettings(page);
	await expect(page.locator('button.settings')).toContainText('all strings, Bass');
});

for (const width of VIEWPORTS) {
	for (const colorScheme of COLOR_SCHEMES) {
		test(`fits ${width}px in ${colorScheme}, from the question to a miss`, async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			await page.emulateMedia({ colorScheme });
			await page.goto('/fretboard?seed=browser');
			const note = await markedNote(page);
			await expect(marks(page, 'note')).toBeInViewport();
			await expectNoSidewaysScroll(page);
			await noteButton(page, (note + 1) % 12).click();
			await expect(verdict(page)).toHaveText('Not quite');
			await expectNoSidewaysScroll(page);
		});
	}
}
