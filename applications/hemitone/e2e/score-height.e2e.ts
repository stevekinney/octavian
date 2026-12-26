import { expect, test } from './test.ts';
import { answerUntil, verdict } from './drill.ts';

/** Laptop windows with the browser's own bars taken off, and a tablet held upright. */
const SCREENS = [
	{ width: 1280, height: 800 },
	{ width: 1280, height: 620 },
	{ width: 900, height: 600 },
	{ width: 768, height: 1024 }
];

for (const size of SCREENS)
	test(`the score and a long list of misses fit at ${size.width} by ${size.height}`, async ({
		page
	}) => {
		await page.setViewportSize(size);
		await page.goto('/ear-training?seed=browser');
		await page.getByRole('button', { name: 'Start', exact: true }).click();
		// The same key every time, so each note asked for is a different pair.
		for (let miss = 0; miss < 9; miss++) {
			await answerUntil(page, 'Not quite', () => page.keyboard.press('c'), 'Next note');
			await page.getByRole('button', { name: 'Next note' }).click();
		}
		// The last question can leave the page scrolled down.
		await page.getByRole('button', { name: 'Play the note again' }).focus();
		await page.evaluate(() => scrollTo(0, 80));
		await page.getByRole('button', { name: 'Finish set' }).press('Enter');

		await expect(page.getByText('Set finished', { exact: true })).toBeInViewport({ ratio: 1 });
		await expect(page.getByRole('heading', { name: 'What you mixed up' })).toBeInViewport({
			ratio: 1
		});
		await expect(page.getByRole('button', { name: 'New set' })).toBeInViewport({ ratio: 1 });
		const past = await page.evaluate(() => ({
			scrolled: scrollY,
			card: Math.max(
				0,
				document.querySelector('.card')!.getBoundingClientRect().bottom - innerHeight
			)
		}));
		expect(past).toEqual({ scrolled: 0, card: 0 });

		// A list too long for the card scrolls inside it, and the score stays where it is.
		const last = page.getByRole('listitem').last();
		const more = page.getByText(/more below/);
		if (await more.isVisible()) {
			await expect(last).not.toBeInViewport({ ratio: 0.9 });
			await expect(async () => {
				if (await more.isVisible()) await more.click({ timeout: 500 });
				await expect(last).toBeInViewport({ ratio: 0.9, timeout: 500 });
			}).toPass();
			await expect(more).toBeHidden();
			await page.getByText('Back to the top').click();
			await expect(page.getByRole('listitem').first()).toBeInViewport({ ratio: 0.9 });
			await expect(more).toBeVisible();
			await page.getByRole('listitem').last().scrollIntoViewIfNeeded();
		}
		await expect(last).toBeInViewport({ ratio: 0.9 });
		await expect(page.getByText('Set finished', { exact: true })).toBeInViewport({ ratio: 1 });
	});

test('the list of misses ends on a whole row after a set played to the end', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 553 });
	// Without motion the list measures itself before the score has settled to its full height.
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/ear-training?seed=browser');
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	const finished = page.getByText('Set finished', { exact: true });
	const next = page.getByRole('button', { name: /^(Next note|See your set)$/ });
	const asking = page.getByRole('button', { name: 'Play the note again' });
	for (let question = 0; question < 20; question++) {
		await page.keyboard.press('c');
		await expect(verdict(page)).toBeVisible();
		if ((await verdict(page).textContent())?.trim() === 'Not quite') await next.click();
		await expect(verdict(page)).toBeHidden();
		await expect(asking.or(finished)).toBeVisible();
	}
	await expect(finished).toBeVisible();
	const cut = () =>
		page.locator('.review ul').evaluate((list) => {
			const end = list.getBoundingClientRect().bottom;
			return [...list.children].filter((row) => {
				const { top, bottom } = row.getBoundingClientRect();
				return top < end - 1 && bottom > end + 1;
			}).length;
		});
	await expect.poll(cut).toBe(0);
});

test('the list of misses takes all the room the card has for it', async ({ page }) => {
	await page.setViewportSize({ width: 768, height: 1024 });
	// Without motion the list measures itself while the last answer still fills the card.
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/chord-training?seed=browser');
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	const choices = page.getByRole('group', { name: 'Choose the chord' }).getByRole('button');
	const rows = page.locator('.review ul');
	for (let miss = 0; miss < 12; miss++) {
		await answerUntil(page, 'Not quite', () => choices.nth(miss % 4).click(), 'Next chord');
		await page.getByRole('button', { name: /^(Next chord|See your set)$/ }).click();
		if (await rows.isVisible()) break;
	}
	if (!(await rows.isVisible())) await page.getByRole('button', { name: 'Finish set' }).click();
	await expect(rows).toBeVisible();
	// Stuck at the size it first measured, the list stops at four rows.
	await expect.poll(() => rows.evaluate((list) => list.clientHeight)).toBeGreaterThan(300);
});
