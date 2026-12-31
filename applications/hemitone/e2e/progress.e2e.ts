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

test('a phone lists the weakest notes first, and draws a bar for one never named right', async ({
	page
}) => {
	await saveHistory(page);
	await page.setViewportSize({ width: 390, height: 664 });
	await page.goto('/progress');
	const chart = page.getByRole('img', {
		name: /^Share correct: E 0%, G 50%, C 100%, C.* not asked yet/
	});
	await expect(chart).toBeVisible();
	const [never, always] = [chart.locator('.track').first(), chart.locator('.track').last()];
	expect((await never.boundingBox())!.width).toBe((await always.boundingBox())!.width);
	await expect(never).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
	await expect(chart.getByText('The other notes')).toBeVisible();
	await expect(chart.locator('.unasked')).toHaveText(
		'Not asked yet C♯, D, D♯, F, F♯, G♯, A, A♯ and B'
	);

	// A set takes two lines: what was practiced beside the score, and how beside the day.
	const set = page.getByRole('listitem').filter({ hasText: '2 of 5' });
	await expect(set.getByText('Chromatic', { exact: true })).toBeVisible();
	expect((await set.boundingBox())!.height).toBeLessThan(70);
});

for (const width of [320, 390])
	test(`a missed chord says which name was the guess at ${width}px, clear of the count`, async ({
		page
	}) => {
		await page.addInitScript(() => {
			const miss = {
				at: 1,
				responseTime: 900,
				subject: 'halfDiminishedSeventh',
				answer: 'diminishedSeventh',
				correct: false,
				subjectNotes: [60],
				answerNotes: [61]
			};
			localStorage.setItem('hemitone:answers:chord-training', JSON.stringify([miss, miss]));
		});
		await page.setViewportSize({ width, height: 664 });
		await page.goto('/progress?drill=chord-training');
		const row = page.getByRole('listitem').filter({ hasText: 'twice' });
		await expect(row.getByText('You said')).toBeVisible();
		const count = (await row.getByText('twice').boundingBox())!;
		const [answer, guess] = await Promise.all(
			[row.locator('.name').first(), row.getByText('You said')].map((part) => part.boundingBox())
		);
		// Level with the first of the two lines the answer takes.
		expect(Math.abs(answer!.y - count.y)).toBeLessThan(10);
		expect(answer!.x + answer!.width).toBeLessThanOrEqual(count.x);
		expect(guess!.y).toBeGreaterThanOrEqual(answer!.y + answer!.height - 1);
		expect(guess!.y).toBeGreaterThanOrEqual(count.y + count.height - 1);
	});

test('the two lists beside each other share their rows and end together', async ({ page }) => {
	await saveHistory(page);
	await page.addInitScript(() => {
		const set = { drill: 'ear-training', summary: 'Chromatic, octave 4', right: 2, total: 5 };
		localStorage.setItem(
			'hemitone:sets',
			JSON.stringify([1, 2, 3, 4, 5].map((at) => ({ ...set, at })))
		);
		const miss = (subject: number) => ({
			at: 1,
			responseTime: 900,
			subject: String(subject),
			answer: String(subject + 1),
			correct: false,
			subjectNotes: [60],
			answerNotes: [61]
		});
		localStorage.setItem('hemitone:answers:ear-training', JSON.stringify([0, 2, 4, 6].map(miss)));
	});
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/progress');
	const tops = (name: string) =>
		page
			.locator('.lists .panel')
			.filter({ has: page.getByRole('heading', { name }) })
			.locator('li')
			.evaluateAll((rows) => rows.map((row) => Math.round(row.getBoundingClientRect().top)));
	const mixUps = await tops('What you mix up most');
	expect(mixUps).toHaveLength(5);
	expect(await tops('Recent sets')).toEqual(mixUps);
});
