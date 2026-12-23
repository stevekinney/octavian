import { expect, test, type Page } from '@playwright/test';
import {
	COLOR_SCHEMES,
	VIEWPORTS,
	closeSettings,
	expectNoSidewaysScroll,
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
});

test('finding a note takes it in any octave and then shows every place', async ({ page }) => {
	await page.goto('/fretboard?exercise=find&seed=browser&focus=4');
	await expect(page.locator('.target')).toHaveText('E');
	await fret(page, 5, 7).click();
	await expect(verdict(page)).toHaveText('Correct');
	await expect(marks(page, 'place')).not.toHaveCount(0);
	await expect(page.getByText(/places in frets 0 to \d+/i)).toBeVisible();
	await expect(verdict(page)).toBeHidden();
	await fret(page, 6, 1).click();
	await expect(verdict(page)).toHaveText('Not quite');
	await expect(marks(page, 'guess')).toHaveCount(1);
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

test('reading a note asks with a staff', async ({ page }) => {
	await page.goto('/fretboard?exercise=read&seed=browser&focus=4');
	await expect(page.getByRole('img', { name: /^The note to find: E/ })).toBeVisible();
	await fret(page, 6, 0).click();
	await expect(verdict(page)).toHaveText('Correct');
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
		await drawer.getByRole('button', { name: new RegExp(`^${string},`) }).click();
	await drawer.getByRole('slider', { name: 'Highest fret' }).press('Home');
	await closeSettings(page);
	// The open question keeps the settings it was asked with. After it, one place is left: the open
	// sixth string.
	await noteButton(page, await markedNote(page)).click();
	await expect(verdict(page)).toHaveText('Correct');
	await expect(verdict(page)).toBeHidden();
	await expect(marks(page, 'note')).toHaveAttribute('data-position', '0-0');

	drawer = await openSettings(page);
	await drawer.getByRole('button', { name: /^String 6,/ }).click();
	await expect(drawer.getByRole('status')).toContainText(/string/i);
});

test('changes the tuning, refuses a bad one, and keeps a saved one', async ({ page }) => {
	await page.goto('/fretboard');
	await expect(fretboard(page).getByRole('gridcell')).toHaveCount(6 * 23);
	let drawer = await openSettings(page);
	await drawer
		.getByRole('radiogroup', { name: 'Frets on the neck' })
		.getByRole('radio', { name: '24', exact: true })
		.click();
	const tuning = drawer.getByLabel('Tuning', { exact: true });
	await tuning.selectOption('custom');
	const strings = drawer.getByLabel('Open strings, low to high', { exact: true });
	await strings.fill('not notes');
	await drawer.getByRole('button', { name: 'Apply tuning' }).click();
	await expect(drawer.getByText(/Enter 2–8 notes with octaves/)).toBeVisible();
	await strings.fill('C2 G2 C3 F3 A3 D4');
	await drawer.getByLabel('Save tuning as').fill('My tuning');
	await drawer.getByRole('button', { name: 'Save as new' }).click();
	await expect(drawer.getByRole('button', { name: 'String 6, C2' })).toBeVisible();

	await page.reload();
	drawer = await openSettings(page);
	await tuning.selectOption({ label: 'Saved: My tuning' });
	await expect(drawer.getByRole('button', { name: 'String 6, C2' })).toBeVisible();
	await strings.fill('D2 A2 D3 G3 B3 E4');
	await drawer.getByRole('button', { name: 'Update', exact: true }).click();

	await page.reload();
	drawer = await openSettings(page);
	await tuning.selectOption({ label: 'Saved: My tuning' });
	await expect(drawer.getByRole('button', { name: 'String 6, D2' })).toBeVisible();
	await drawer.getByRole('button', { name: 'Remove', exact: true }).click();
	await expect(tuning.locator('option', { hasText: 'My tuning' })).toHaveCount(0);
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
