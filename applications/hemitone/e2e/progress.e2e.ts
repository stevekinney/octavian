import { expect, test, type Page } from './test.ts';
import { COLOR_SCHEMES, VIEWPORTS, expectNoSidewaysScroll } from './drill.ts';

async function saveHistory(page: Page) {
	await page.addInitScript(() => {
		if (sessionStorage.getItem('saved')) return;
		sessionStorage.setItem('saved', 'yes');
		const answer = (subject: number, given: number) => ({
			at: Date.now(),
			responseTime: 900,
			subject: String(subject),
			answer: String(given),
			correct: subject === given,
			subjectNotes: [60 + subject],
			answerNotes: [60 + given]
		});
		localStorage.setItem(
			'hemitone:answers:ear-training',
			JSON.stringify([answer(4, 7), answer(4, 7), answer(7, 2), answer(7, 7), answer(0, 0)])
		);
		localStorage.setItem(
			'hemitone:sets',
			JSON.stringify([
				{
					at: Date.now(),
					drill: 'ear-training',
					summary: 'Chromatic, octave 4',
					right: 2,
					total: 5
				}
			])
		);
	});
}

test('names the weakest notes and practices only those', async ({ page }) => {
	await saveHistory(page);
	await page.goto('/progress');
	await expect(page.getByRole('heading', { name: 'E and G need the most work' })).toBeVisible();
	await expect(page.getByRole('img', { name: /E 0%.*G 50%/ })).toBeVisible();
	await page.getByRole('button', { name: 'Play E, then G' }).click();
	await expect(page.getByText('2 of 5')).toBeVisible();

	await page.getByRole('link', { name: 'Practice these 2 notes' }).click();
	await expect(page).toHaveURL('/ear-training?focus=4,7');
	const keys = page.getByRole('group', { name: 'Piano keyboard' });
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await expect(keys.getByRole('button', { name: 'C', exact: true })).toHaveAttribute(
		'aria-disabled',
		'true'
	);
	await expect(keys.getByRole('button', { name: 'E', exact: true })).not.toHaveAttribute(
		'aria-disabled',
		'true'
	);
});

test('a drill with no answers points to the drill', async ({ page }) => {
	await saveHistory(page);
	await page.goto('/progress');
	await page
		.getByRole('navigation', { name: 'Drill' })
		.getByRole('link', { name: 'Fretboard' })
		.click();
	await expect(page.getByRole('heading', { name: 'Nothing here yet' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Go to fretboard' })).toHaveAttribute(
		'href',
		'/fretboard'
	);
});

test('clearing the history asks first', async ({ page }) => {
	await saveHistory(page);
	await page.goto('/progress');
	const clear = page.getByRole('main').getByRole('button', { name: 'Clear history' });
	await clear.click();
	const dialog = page.getByRole('dialog', { name: 'Clear your history?' });
	await dialog.getByRole('button', { name: 'Cancel' }).click();
	await expect(page.getByRole('heading', { name: 'E and G need the most work' })).toBeVisible();

	await expect(dialog).toBeHidden();
	await clear.click();
	await dialog.getByRole('button', { name: 'Clear history' }).click();
	await expect(page.getByRole('heading', { name: 'Nothing here yet' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Progress', level: 1 })).toBeFocused();
	expect(await page.evaluate(() => localStorage.getItem('hemitone:sets'))).toBeNull();
});

for (const width of VIEWPORTS) {
	for (const colorScheme of COLOR_SCHEMES) {
		test(`fits ${width}px in ${colorScheme}`, async ({ page }) => {
			await saveHistory(page);
			await page.setViewportSize({ width, height: 800 });
			await page.emulateMedia({ colorScheme });
			await page.goto('/progress');
			await expect(page.getByRole('heading', { name: 'What you mix up most' })).toBeVisible();
			await expectNoSidewaysScroll(page);
		});
	}
}
