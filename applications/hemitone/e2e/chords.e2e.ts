import { expect, test, type Page } from './test.ts';
import { COLOR_SCHEMES, VIEWPORTS, expectNoSidewaysScroll } from './drill.ts';

const chordName = (page: Page) => page.getByRole('textbox', { name: 'Chord name' });
const shapes = (page: Page) => page.getByRole('button', { name: /^Put shape \d+ on the neck$/ });
/** The search runs in a worker and can take several seconds on a busy machine. */
const SEARCH = { timeout: 20_000 };

test('typing a name finds its shapes and puts the first on the neck', async ({ page }) => {
	await page.goto('/chords');
	await expect(chordName(page)).toHaveValue('C');
	await expect(shapes(page)).toHaveCount(4, SEARCH);
	await expect(shapes(page).first()).toHaveAttribute('aria-pressed', 'true');

	await chordName(page).fill('Am');
	await expect(page.getByRole('heading', { name: 'Ways to play Am' })).toBeVisible();
	await expect(page.locator('#chord-notes')).toContainText('A2, E3, A3, C4, E4', SEARCH);
	await expect(shapes(page).first()).toHaveAttribute('aria-pressed', 'true');

	await page.getByRole('button', { name: 'Load more shapes' }).click();
	await expect(shapes(page)).toHaveCount(8, SEARCH);
	await shapes(page).nth(3).click();
	await expect(shapes(page).nth(3)).toHaveAttribute('aria-pressed', 'true');
	await expect(chordName(page)).toHaveValue('Am');
});

test('tapping the neck names the chord', async ({ page }) => {
	await page.goto('/chords');
	const toggle = (index: number) => page.getByTestId(`chord-string-toggle-${index}`);
	await expect(toggle(1)).toBeEnabled();
	// C to Am: the A string opens and the G string is stopped at the second fret.
	await toggle(1).click();
	await expect(toggle(1)).toHaveAttribute('aria-label', /muted/);
	await toggle(1).click();
	await expect(toggle(1)).toHaveAttribute('aria-pressed', 'true');
	await page.getByTestId('chord-cell-3-2').click();
	await expect(chordName(page)).toHaveValue('Am');
	await expect(page.getByRole('heading', { name: 'Ways to play Am' })).toBeVisible();
});

test('dragging across the strings makes a barre', async ({ page }) => {
	await page.goto('/chords');
	await expect(page.getByTestId('chord-cell-0-3')).toBeEnabled();
	const first = (await page.getByTestId('chord-cell-0-3').boundingBox())!;
	const last = (await page.getByTestId('chord-cell-5-3').boundingBox())!;
	await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
	await page.mouse.down();
	await page.mouse.move(last.x + last.width / 2, last.y + last.height / 2, { steps: 6 });
	await page.mouse.up();
	await expect(page.locator('.neck .barre')).toHaveCount(1);
});

test('the filters narrow the shapes and show what they are set to', async ({ page }) => {
	await page.goto('/chords');
	await expect(shapes(page)).toHaveCount(4, SEARCH);
	const filters = page.getByRole('group', { name: 'Narrow the shapes' });
	await filters.getByRole('button', { name: 'Any bass note' }).click();
	await page.getByRole('radio', { name: 'E', exact: true }).click();
	await expect(filters.getByRole('button', { name: /E in the bass/i })).toBeVisible();
	await expect(page.getByText('Bass E2').first()).toBeVisible(SEARCH);
	await expect(page.getByText(/^Bass C/)).toHaveCount(0);
});

test('retuning a string keeps the chord and finds new shapes', async ({ page }) => {
	await page.goto('/chords');
	await expect(shapes(page)).toHaveCount(4, SEARCH);
	const name = page.getByRole('button', { name: 'Retune string 6, E 2' });
	const under = page.locator('.ways');
	const before = await under.boundingBox();
	await name.click();
	expect(await under.boundingBox()).toEqual(before);
	const down = page.getByRole('button', { name: 'Tune string 6 down' });
	await down.click();
	await down.click();
	await expect(page.getByRole('button', { name: 'Drop D tuning' })).toBeVisible();
	await expect(chordName(page)).toHaveValue('C');
	await expect(shapes(page).first()).toHaveAttribute('aria-pressed', 'true', SEARCH);
	await expect(page.locator('.ways').getByRole('img', { name: /^D 2/ }).first()).toBeVisible();
	await page.getByRole('button', { name: 'Back to E2' }).click();
	await expect(page.getByRole('button', { name: 'Standard tuning' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Retune string 6, E 2' })).toBeFocused();
});

test('the bass tuning finds four-string shapes', async ({ page }) => {
	await page.goto('/chords');
	await page.getByRole('button', { name: 'Standard tuning' }).click();
	await page.getByRole('combobox', { name: 'Tuning' }).selectOption('bass');
	await expect(page.getByRole('button', { name: 'Bass tuning' })).toBeVisible();
	await expect(page.locator('#chord-notes')).toContainText('C2, E2, G2, C3', SEARCH);
	await expect(page.getByRole('button', { name: /^Retune string/ })).toHaveCount(4);
});

test('a name that is no chord says so', async ({ page }) => {
	await page.goto('/chords');
	await chordName(page).fill('Hello');
	await expect(page.getByText(/No chord goes by that name/)).toBeVisible();
	await expect(chordName(page)).toHaveAttribute('aria-invalid', 'true');
	await expect(page.getByRole('button', { name: 'Play this shape' })).toBeDisabled();
});

test('on a phone, a filter opens as a sheet at the bottom of the screen', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('/chords');
	await page.getByRole('button', { name: 'Any shape' }).click();
	await expect(page.getByRole('checkbox', { name: 'Barres' })).toBeInViewport();
	await expect
		.poll(async () => {
			const box = await page.locator('dialog[open] .cinder-drawer__panel').boundingBox();
			return box && Math.round(box.y + box.height);
		})
		.toBe(844);
});

for (const width of VIEWPORTS) {
	for (const colorScheme of COLOR_SCHEMES) {
		test(`fits ${width}px in ${colorScheme}`, async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			await page.emulateMedia({ colorScheme });
			await page.goto('/chords');
			await expect(shapes(page)).toHaveCount(4, SEARCH);
			await expectNoSidewaysScroll(page);
		});
	}
}
