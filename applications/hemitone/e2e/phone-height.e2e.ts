import { expect, test, type Page } from './test.ts';
import { answerUntil, closeSettings, openSettings } from './drill.ts';

/** What small phones leave for the page once the browser's bars are drawn, held each way. */
const PHONES = [
	{ width: 320, height: 568 },
	{ width: 375, height: 553 },
	{ width: 640, height: 331 },
	{ width: 667, height: 331 },
	{ width: 844, height: 340 },
	{ width: 932, height: 370 }
];

/** What the drill hides or needs scrolling to reach. Nothing, when the drill fits. */
const misfits = (page: Page) =>
	page.evaluate(() => {
		const found: string[] = [];
		// The explanation under a drill may be scrolled to, but the drill itself never needs it.
		if (scrollY > 0) found.push(`the page has scrolled ${scrollY}px`);
		const drill = document.querySelector('.drill')!.getBoundingClientRect();
		const over = Math.ceil(drill.bottom - innerHeight);
		if (over > 0) found.push(`the drill is ${over}px taller than the screen`);
		const explanation = document.querySelector('.explanation h2')!.getBoundingClientRect();
		if (explanation.top < innerHeight) found.push('the explanation shows beside the drill');
		const wide = document.documentElement.scrollWidth - innerWidth;
		if (wide > 0) found.push(`the page is ${wide}px too wide`);
		for (const screen of document.querySelectorAll('.screen:not([inert])')) {
			const cut = screen.scrollHeight - screen.clientHeight;
			if (cut > 1) found.push(`the screen hides ${cut}px`);
		}
		for (const control of document.querySelectorAll('.drill button:not([role="gridcell"])')) {
			if (!control.checkVisibility() || control.closest('[inert]')) continue;
			const { top, bottom } = control.getBoundingClientRect();
			if (top < 0 || bottom > innerHeight)
				found.push(`"${control.ariaLabel ?? control.textContent?.trim()}" is off the screen`);
		}
		const next = document.querySelector('.next-button')?.getBoundingClientRect();
		for (const text of document.querySelectorAll('.drill .screen :is(p, .caption, .asked)')) {
			if (!next || text.closest('[inert], [aria-hidden="true"]:not(.asked)')) continue;
			const { top, bottom, left, right } = text.getBoundingClientRect();
			if (top < next.bottom && bottom > next.top + 1 && left < next.right && right > next.left)
				found.push(`"${text.textContent?.trim()}" is behind the next button`);
		}
		return found;
	});
const expectFit = (page: Page) => expect.poll(() => misfits(page)).toEqual([]);

const start = (page: Page) => page.getByRole('button', { name: 'Start', exact: true }).click();
const fret = (page: Page, string: number, number: number) =>
	page.getByRole('gridcell', { name: `String ${string} fret ${number}`, exact: true });

const answerFSharp = async (page: Page) => {
	await page.goto('/key-signatures?seed=browser&focus=F%23');
	await page.getByRole('button', { name: 'F sharp major', exact: true }).click();
};

test('a right key keeps its staff and the words about it on a typical phone', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 664 });
	await answerFSharp(page);
	const [staff, clue, found] = await Promise.all([
		page.locator('.reading svg').isVisible(),
		page.getByText(/^The last sharp is/).isVisible(),
		misfits(page)
	]);
	expect({ staff, clue, found }).toEqual({ staff: true, clue: true, found: [] });
});

for (const size of PHONES) {
	test.describe(`at ${size.width} by ${size.height}`, () => {
		test.use({ viewport: size, hasTouch: true });

		test('ear training never scrolls', async ({ page }) => {
			await page.goto('/ear-training?seed=browser');
			await expectFit(page);
			await start(page);
			await expectFit(page);
			await answerUntil(page, 'Not quite', () => page.keyboard.press('c'), 'Next note');
			await expectFit(page);
		});

		test('chord training never scrolls, with every seventh chord to choose from', async ({
			page
		}) => {
			await page.goto('/chord-training?seed=browser');
			const drawer = await openSettings(page);
			await drawer.getByRole('button', { name: 'Sevenths', exact: true }).click();
			await closeSettings(page);
			const choices = page.getByRole('group', { name: 'Choose the chord' }).getByRole('button');
			await expect(choices).toHaveCount(11);
			await start(page);
			await expectFit(page);
			await answerUntil(page, 'Not quite', () => choices.last().click(), 'Next chord');
			await expectFit(page);
		});

		test('key signatures never scroll, on either side of the card', async ({ page }) => {
			await page.goto('/key-signatures?seed=browser&focus=C%23,Cb');
			await expectFit(page);
			await page.getByRole('button', { name: 'C major', exact: true }).click();
			await expect(page.getByRole('button', { name: 'Next card' })).toBeFocused();
			await expectFit(page);
		});

		test('a right key names itself, without words about a staff that is not there', async ({
			page
		}) => {
			await answerFSharp(page);
			await expect(page.getByText('the answer, 6 sharps')).toBeInViewport({ ratio: 1 });
			// Once, not polled: a right answer soon moves on to a screen that fits.
			const [staff, clue, found] = await Promise.all([
				page.locator('.reading svg').isVisible(),
				page.locator('.clue').isVisible(),
				misfits(page)
			]);
			expect({ staff, clue, found }).toEqual({ staff: false, clue: false, found: [] });
		});

		test('the end of a deck shows what to do next without scrolling', async ({ page }) => {
			await page.goto('/key-signatures?seed=browser&focus=C%23,Cb');
			await page.getByRole('button', { name: 'C major', exact: true }).click();
			await page.getByRole('button', { name: 'Next card' }).click();
			await page.getByRole('button', { name: 'C major', exact: true }).click();
			await page.getByRole('button', { name: 'See your score' }).click();
			await expect(page.getByText('Deck finished')).toBeVisible();
			await expectFit(page);
		});

		for (const [drill, address, next] of [
			['ear training', '/ear-training?seed=browser', 'Next note'],
			['chord training', '/chord-training?seed=browser', 'Next chord'],
			['naming a note', '/fretboard?seed=browser', 'Next note'],
			['reading a note', '/fretboard?exercise=read&seed=browser&focus=4', 'Next note']
		] as const)
			test(`the score after ${drill} fits, with a pair that was mixed up`, async ({ page }) => {
				await page.goto(address);
				const begin = page.getByRole('button', { name: 'Start', exact: true });
				if (drill.endsWith('training')) await begin.click();
				const answer = () =>
					drill === 'chord training'
						? page
								.getByRole('group', { name: 'Choose the chord' })
								.getByRole('button')
								.last()
								.click()
						: drill === 'reading a note'
							? fret(page, 6, 1).click()
							: page.keyboard.press('c');
				await answerUntil(page, 'Not quite', answer, next);
				await page.getByRole('button', { name: next }).click();
				await page.getByRole('button', { name: /^Finish/ }).click();
				await expect(page.getByRole('heading', { name: 'What you mixed up' })).toBeVisible();
				await expectFit(page);
			});

		test('a long list of misses keeps the score whole and the buttons in view', async ({
			page
		}) => {
			await page.goto('/fretboard?exercise=read&seed=browser');
			for (const place of [1, 3, 5, 7, 9]) {
				await fret(page, 5, place).click();
				await expect(page.getByText(/^\s*(Correct|Not quite)\s*$/)).toBeVisible();
				const next = page.getByRole('button', { name: 'Next note' });
				if (await next.isVisible()) await next.click();
				await expect(page.getByText(/^\s*(Correct|Not quite)\s*$/)).toBeHidden();
			}
			await page.getByRole('button', { name: /^Finish/ }).click();
			await expect(page.getByRole('heading', { name: 'What you mixed up' })).toBeVisible();
			await expect(page.getByText('Set finished', { exact: true })).toBeInViewport({ ratio: 1 });
			// The list scrolls inside the card, so its later rows start out of view.
			const last = page.getByRole('listitem').last();
			await expect(last).not.toBeInViewport();
			expect((await misfits(page)).filter((found) => !found.startsWith('"Play '))).toEqual([]);
			await last.scrollIntoViewIfNeeded();
			await expect(last).toBeInViewport({ ratio: 0.9 });
			await expect(page.getByRole('button', { name: 'New set' })).toBeInViewport({ ratio: 1 });
		});

		test('a sound that cannot start says so, without making the page scroll', async ({ page }) => {
			await page.addInitScript(() => {
				AudioContext.prototype.resume = () => Promise.reject(new Error('blocked'));
				Object.defineProperty(AudioContext.prototype, 'state', { get: () => 'suspended' });
			});
			await page.goto('/ear-training?seed=browser');
			await start(page);
			await answerUntil(page, 'Not quite', () => page.keyboard.press('c'), 'Next note');
			await expect(page.getByText('Sound could not start. Try again.')).toBeInViewport({
				ratio: 1
			});
			await expectFit(page);
		});

		test('a deck with every key missed names them all', async ({ page }) => {
			await page.goto('/key-signatures?seed=browser');
			const score = page.getByText('Deck finished');
			const sharp = page.getByRole('button', { name: 'C sharp major', exact: true });
			const flat = page.getByRole('button', { name: 'C flat major', exact: true });
			for (let card = 0; card < 15; card++) {
				const clef = await page
					.getByRole('img', { name: /clef with/ })
					.first()
					.getAttribute('aria-label');
				await (clef?.includes('7 sharps') ? flat : sharp).click();
				await page.getByRole('button', { name: /^(Next card|See your score)$/ }).click();
			}
			await expect(score).toBeVisible();
			const keys = page.getByRole('list', { name: 'Keys you missed' }).getByRole('listitem');
			await expect(keys).toHaveCount(15);
			for (const key of await keys.all()) await expect(key).toBeInViewport({ ratio: 0.95 });
			await expectFit(page);
		});

		test('naming a note never scrolls', async ({ page }) => {
			await page.goto('/fretboard?seed=browser');
			await expectFit(page);
			await expect(page.locator('[data-mark="note"]')).toBeInViewport({ ratio: 1 });
			await answerUntil(page, 'Not quite', () => page.keyboard.press('c'), 'Next note');
			await expectFit(page);
			await expect(page.locator('[data-mark="note"]')).toBeInViewport();
			await expect(page.locator('[data-mark="guess"]')).toBeInViewport();
		});

		test('a guess past the last fret of the range is still on the neck', async ({ page }) => {
			await page.goto('/fretboard?seed=browser');
			const note = page.locator('[data-mark="note"]');
			const pad = page.getByRole('group', { name: 'Name the marked note' });
			// Frets 0 to 12 are asked, so from fret 8 up a guess five semitones higher is past them.
			for (let asked = 0; asked < 20; asked++) {
				const [string, place] = (await note.getAttribute('data-position'))!.split('-').map(Number);
				const high = place! >= 8;
				const guess = ([40, 45, 50, 55, 59, 64][string!]! + place! + (high ? 5 : 0)) % 12;
				await pad.getByRole('button').nth(guess).click();
				if (high) break;
				await expect(page.getByText(/^\s*Correct\s*$/)).toBeVisible();
				await expect(page.getByText(/^\s*Correct\s*$/)).toBeHidden();
			}
			await expect(page.getByText(/^\s*Not quite\s*$/)).toBeVisible();
			await expect(note).toBeInViewport();
			await expect(page.locator('[data-mark="guess"]')).toBeInViewport();
			await expectFit(page);
		});

		for (const exercise of ['find', 'read'])
			test(`the whole range is on screen to ${exercise} a note`, async ({ page }) => {
				await page.goto(`/fretboard?exercise=${exercise}&seed=browser&focus=4`);
				await expect(page.getByRole('gridcell')).toHaveCount(6 * 13);
				for (const corner of [fret(page, 6, 0), fret(page, 1, 12)])
					await expect(corner).toBeInViewport({ ratio: 1 });
				await expectFit(page);
				// The longest caption a guess can have.
				await fret(page, 1, 11).click();
				await expect(page.getByRole('button', { name: 'Next note' })).toBeVisible();
				await expectFit(page);
				// What was misread stays, to compare with the answer.
				if (exercise === 'read')
					await expect(page.getByRole('img', { name: /^The note you read: E/ })).toBeInViewport({
						ratio: 1
					});
				for (const place of await page.locator('[data-mark]').all())
					await expect(place).toBeInViewport({ ratio: 1 });
			});
	});
}

test('very large text scrolls rather than being cut off', async ({ page }) => {
	await page.setViewportSize(PHONES[0]!);
	await page.goto('/key-signatures?seed=browser');
	await page.addStyleTag({ content: 'html { font-size: 200% }' });
	const last = page.getByRole('button', { name: 'C flat major', exact: true });
	await last.scrollIntoViewIfNeeded();
	await expect(last).toBeInViewport({ ratio: 1 });
	await last.click();
	await expect(page.getByText(/^\s*(Correct|Not quite)\s*$/)).toBeVisible();
});

test('long chord names from saved answers never run into each other in the list of mix-ups', async ({
	page
}) => {
	await page.setViewportSize(PHONES[0]!);
	await page.addInitScript(() => {
		localStorage.setItem(
			'hemitone:answers:chord-training',
			JSON.stringify([
				{
					at: Date.now(),
					responseTime: 900,
					subject: 'diminished',
					answer: 'augmented',
					correct: false,
					subjectNotes: [60, 63, 66],
					answerNotes: [60, 64, 68]
				}
			])
		);
	});
	await page.goto('/progress?drill=chord-training');
	const names = page.getByRole('listitem').first().locator('.name');
	await expect(names).toHaveCount(2);
	await expect(names.last()).toHaveText('Augmented');
	const cut = await names.evaluateAll((all) =>
		all.filter((name) => name.scrollWidth > name.clientWidth + 1 && name.clientWidth > 0)
	);
	expect(cut).toEqual([]);
	const [first, second] = [await names.first().boundingBox(), await names.last().boundingBox()];
	expect(second!.y).toBeGreaterThanOrEqual(first!.y + first!.height);
});
