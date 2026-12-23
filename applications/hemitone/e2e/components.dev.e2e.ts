import { expect, test, type Page } from './test.ts';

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
		hemitoneFixture: Fixture;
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
	await page.waitForFunction(() => 'hemitoneFixture' in window);
	await page.evaluate(
		([component, properties, callbacks]) =>
			window.hemitoneFixture.mount(component, properties, callbacks),
		[component, properties, callbacks] as const
	);
}

const update = (page: Page, properties: Record<string, unknown>) =>
	page.evaluate((properties) => window.hemitoneFixture.update(properties), properties);

const setWidth = (page: Page, width: string) =>
	page.evaluate((width) => window.hemitoneFixture.setWidth(width), width);

const calls = (page: Page, callback: string) =>
	page.evaluate((callback) => window.hemitoneFixture.calls[callback], callback);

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

	test('renders a barre as one bar with a numbered dot on each string it holds', async ({
		page
	}) => {
		await mount(page, 'chord-chart', {
			frets: [3, 5, 5, 3, 3, 3],
			fingers: [1, 3, 4, 1, 1, 1],
			barres: [{ finger: 1, fret: 3, fromString: 0, toString: 5 }]
		});
		await expect(page.locator('.dot')).toHaveCount(6);
		await expect(page.locator('.finger')).toHaveText(['1', '3', '4', '1', '1', '1']);
		await expect(page.locator('.barre')).toHaveCount(1);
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
			marks: [{ stringIndex: 0, fret: 0, kind: 'note' }],
			disabled: true
		});
		await setWidth(page, '264px');
		const pageTop = await page.evaluate(() => window.scrollY);
		await update(page, { marks: [{ stringIndex: 0, fret: 19, kind: 'note' }], disabled: true });
		await expect
			.poll(() =>
				page.evaluate(() => {
					const fixture = document.querySelector('[data-testid="fixture"]')!;
					const target = fixture.querySelector('[data-mark="note"]')!.getBoundingClientRect();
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
		await update(page, { marks: [{ stringIndex: 1, fret: 20, kind: 'guess' }] });
		await expect
			.poll(() =>
				page.evaluate(() => {
					const fixture = document.querySelector('[data-testid="fixture"]')!;
					const selected = fixture.querySelector('[data-mark="guess"]')!.getBoundingClientRect();
					const viewport = fixture.querySelector('.fretboard-scroll')!.getBoundingClientRect();
					return selected.top >= viewport.top + 36 && selected.bottom <= viewport.bottom;
				})
			)
			.toBe(true);
	});
});
