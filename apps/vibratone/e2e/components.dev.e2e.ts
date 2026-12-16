import { expect, test, type Page } from '@playwright/test';

// Component tests that need real layout, fonts, or SVG geometry, which happy-dom lacks. They
// drive the development-only `/component-fixtures` page; the rest of each component's tests run
// under `bun test`.

type Fixture = {
	calls: Record<string, unknown[][]>;
	mount(component: string, properties: Record<string, unknown>, callbacks?: string[]): void;
	update(properties: Record<string, unknown>): void;
	setWidth(width: string | undefined): void;
};

declare global {
	interface Window {
		vibratoneFixture: Fixture;
	}
}

// The viewport Vitest browser mode used when these tests ran there.
test.use({ viewport: { width: 414, height: 896 } });

async function mount(
	page: Page,
	component: string,
	properties: Record<string, unknown> = {},
	callbacks: string[] = []
) {
	await page.goto('/component-fixtures');
	await page.waitForFunction(() => 'vibratoneFixture' in window);
	await page.evaluate(
		([component, properties, callbacks]) =>
			window.vibratoneFixture.mount(component, properties, callbacks),
		[component, properties, callbacks] as const
	);
}

const update = (page: Page, properties: Record<string, unknown>) =>
	page.evaluate((properties) => window.vibratoneFixture.update(properties), properties);

const setWidth = (page: Page, width: string) =>
	page.evaluate((width) => window.vibratoneFixture.setWidth(width), width);

const calls = (page: Page, callback: string) =>
	page.evaluate((callback) => window.vibratoneFixture.calls[callback], callback);

test.describe('ChordChart', () => {
	test('renders barres and emits controlled fret edits', async ({ page }) => {
		await mount(
			page,
			'chord-chart',
			{
				frets: [null, 3, 2, 0, 1, 0],
				barres: [{ finger: 1, fret: 1, fromString: 0, toString: 5 }]
			},
			['onFretChange']
		);
		await expect(page.locator('.barre')).toHaveCount(1);
		await page.getByTestId('chord-cell-1-3').click();
		expect(await calls(page, 'onFretChange')).toEqual([[1, null]]);
	});

	test('renders a barre as one rounded shape without duplicate dots or finger labels', async ({
		page
	}) => {
		await mount(page, 'chord-chart', {
			frets: [3, 5, 5, 3, 3, 3],
			fingers: [1, 3, 4, 1, 1, 1],
			barres: [{ finger: 1, fret: 3, fromString: 0, toString: 5 }]
		});
		await expect(page.locator('.dot')).toHaveCount(2);
		await expect(page.locator('.finger')).toHaveCount(2);
		await expect(page.locator('.barre-finger')).toHaveCount(1);
		const barre = page.locator('.barre');
		await expect(barre).toHaveCSS('stroke-width', '18px');
		await expect(barre).toHaveCSS('stroke-linecap', 'round');
	});

	test('aligns the clickable cell with its displayed string and fret', async ({ page }) => {
		await mount(page, 'chord-chart', {}, ['onFretChange']);
		const cell = (await page.getByTestId('chord-cell-1-3').boundingBox())!;
		const dot = (await page.locator('.dot').first().boundingBox())!;
		expect(Math.abs(cell.x + cell.width / 2 - dot.x - dot.width / 2)).toBeLessThan(1);
		expect(Math.abs(cell.y + cell.height / 2 - dot.y - dot.height / 2)).toBeLessThan(1);
	});
});

test.describe('Fretboard', () => {
	test('reveals changing targets beyond the sticky labels and supports Home navigation', async ({
		page
	}) => {
		await mount(page, 'fretboard', {
			orientation: 'horizontal',
			highlighted: { stringIndex: 0, fret: 0 },
			disabled: true
		});
		await setWidth(page, '264px');
		const pageTop = await page.evaluate(() => window.scrollY);
		await update(page, { highlighted: { stringIndex: 0, fret: 19 }, disabled: true });
		await expect
			.poll(() =>
				page.evaluate(() => {
					const fixture = document.querySelector('[data-testid="fixture"]')!;
					const target = fixture
						.querySelector('[data-highlighted="true"]')!
						.getBoundingClientRect();
					const label = fixture.querySelector('.axis-label')!.getBoundingClientRect();
					const viewport = fixture.querySelector('.fretboard-scroll')!.getBoundingClientRect();
					return target.left >= label.right && target.right <= viewport.right;
				})
			)
			.toBe(true);
		expect(await page.evaluate(() => window.scrollY)).toBe(pageTop);
		await page.getByRole('gridcell', { name: 'String 6 fret 19', exact: true }).focus();
		await page.keyboard.press('Home');
		expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe(
			'String 6 fret 0'
		);
		await expect
			.poll(() => page.locator('.fretboard-scroll').evaluate((element) => element.scrollLeft))
			.toBe(0);
	});

	test('uses vertical spatial arrow directions and reveals an off-screen selection', async ({
		page
	}) => {
		await mount(page, 'fretboard', { orientation: 'vertical' });
		await page.getByRole('gridcell', { name: 'String 6 fret 0', exact: true }).click();
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('ArrowRight');
		expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe(
			'String 5 fret 1'
		);
		await update(page, { selected: { stringIndex: 1, fret: 20 } });
		await expect
			.poll(() =>
				page.evaluate(() => {
					const fixture = document.querySelector('[data-testid="fixture"]')!;
					const selected = fixture.querySelector('[aria-selected="true"]')!.getBoundingClientRect();
					const viewport = fixture.querySelector('.fretboard-scroll')!.getBoundingClientRect();
					return selected.top >= viewport.top + 36 && selected.bottom <= viewport.bottom;
				})
			)
			.toBe(true);
	});
});

test.describe('MusicNotation', () => {
	const firstMeasure = (page: Page) => page.getByTestId('measure-0');
	const waitForNotation = (page: Page) => expect(firstMeasure(page).locator('svg')).toHaveCount(1);

	test('renders the default treble clef with an accessible description', async ({ page }) => {
		await mount(page, 'music-notation');
		await waitForNotation(page);
		await expect(
			page.getByRole('img', { name: 'Music notation in treble clef, key C' })
		).toBeVisible();
	});

	test('supports every VexFlow clef and an answer-safe label override', async ({ page }) => {
		await mount(page, 'music-notation', { ariaLabel: 'Identify this notation' });
		for (const clef of [
			'treble',
			'bass',
			'alto',
			'tenor',
			'percussion',
			'soprano',
			'mezzo-soprano',
			'baritone-c',
			'baritone-f',
			'subbass',
			'french',
			'tab'
		]) {
			await update(page, { clef, ariaLabel: 'Identify this notation' });
			await waitForNotation(page);
		}
		await expect(page.getByRole('img', { name: 'Identify this notation' }).last()).toBeVisible();
	});

	test('renders single notes and chords with typed durations', async ({ page }) => {
		await mount(page, 'music-notation', {
			notes: [
				{ keys: ['c/4'], duration: 'q' },
				{ keys: ['c/4', 'e/4', 'g/4'], duration: 'h', dots: 1 }
			]
		});
		await waitForNotation(page);
		await expect(firstMeasure(page).locator('.vf-stavenote').first()).toBeAttached();
		await expect(firstMeasure(page).locator('.vf-notehead').first()).toBeAttached();
	});

	test('renders multiple measures and applies key and time signatures', async ({ page }) => {
		await mount(page, 'music-notation', {
			keySignature: 'Bb',
			timeSignature: '3/4',
			measures: [
				{ notes: [{ keys: ['c/4'], duration: 'q' }] },
				{ notes: [{ keys: ['d/4'], duration: 'q' }] }
			]
		});
		await waitForNotation(page);
		await expect(page.getByTestId('measure-1').locator('svg')).toHaveCount(1);
		await expect(firstMeasure(page).locator('.vf-timesignature').first()).toBeAttached();
		await expect(firstMeasure(page).locator('.vf-keysignature').first()).toBeAttached();
	});

	test('updates rendered notes and keeps each stave at a readable width', async ({ page }) => {
		await mount(page, 'music-notation', { notes: [{ keys: ['c/4'], duration: 'q' }] });
		await waitForNotation(page);
		await update(page, {
			notes: [
				{ keys: ['c/4', 'e/4', 'g/4'], duration: 'h', dots: 1 },
				{ keys: ['b/4'], duration: '8' }
			]
		});
		await expect(firstMeasure(page).locator('.vf-stavenote').first()).toBeAttached();
		await expect(firstMeasure(page).locator('.vf-notehead')).toHaveCount(4);
		await expect(firstMeasure(page).locator('.vf-accidental')).toHaveCount(0);
	});

	test('resizes without clipping glyphs and contains dense measures in a scroll region', async ({
		page
	}) => {
		await mount(page, 'music-notation', {
			keySignature: 'C#',
			measures: [{ notes: Array.from({ length: 24 }, () => ({ keys: ['c/6'], duration: '16' })) }]
		});
		await setWidth(page, '260px');
		await waitForNotation(page);
		await expect
			.poll(() => firstMeasure(page).evaluate((element) => element.getBoundingClientRect().width))
			.toBe(260);
		await expect(firstMeasure(page)).toHaveCSS('overflow-x', 'auto');
		const geometry = await firstMeasure(page).evaluate((measure) => {
			const svg = measure.querySelector('svg')!;
			const bounds = svg.getBBox();
			const box = svg.viewBox.baseVal;
			return {
				scrollWidth: measure.scrollWidth,
				clientWidth: measure.clientWidth,
				top: bounds.y,
				bottom: bounds.y + bounds.height,
				viewTop: box.y,
				viewBottom: box.y + box.height
			};
		});
		expect(geometry.scrollWidth).toBeGreaterThan(geometry.clientWidth);
		expect(geometry.top).toBeGreaterThanOrEqual(geometry.viewTop);
		expect(geometry.bottom).toBeLessThanOrEqual(geometry.viewBottom);
		await setWidth(page, '520px');
		await expect
			.poll(() => firstMeasure(page).evaluate((element) => element.getBoundingClientRect().width))
			.toBe(520);
		await expect(page.getByTestId('fixture').locator('svg')).toHaveCount(1);
	});
});
