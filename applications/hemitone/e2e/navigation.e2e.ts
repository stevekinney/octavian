import { expect, test, type Page } from './test.ts';

const PAGES = [
	['Ear training', '/ear-training', 'Ear training: name notes by ear'],
	['Chord training', '/chord-training', 'Chord training: name chords by ear'],
	['Key signatures', '/key-signatures', 'Key signature flash cards'],
	['Fretboard', '/fretboard', 'Guitar fretboard note trainer'],
	['Chord finder', '/chords', 'Guitar chord finder for any tuning'],
	['Progress', '/progress', 'Progress']
] as const;
/** Progress shows only what one browser has saved, so search engines skip it. */
const SEARCHED = PAGES.filter(([, path]) => path !== '/progress');

const navigation = (page: Page) => page.getByRole('navigation', { name: /^Primary/ }).first();
// The open phone menu sits outside the bar, so links are looked up on the whole page.
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });

test('the menu opens, and Escape closes it and gives the focus back', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 667 });
	await page.goto('/ear-training');
	const toggle = navigation(page).getByRole('button', { name: 'Navigation menu' });
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await expect(link(page, 'Fretboard')).toBeHidden();
	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await expect(link(page, 'Fretboard')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await expect(toggle).toBeFocused();
});

test('the menu closes when a page is chosen', async ({ page }) => {
	await page.setViewportSize({ width: 375, height: 667 });
	await page.goto('/ear-training');
	const toggle = navigation(page).getByRole('button', { name: 'Navigation menu' });
	await toggle.click();
	await link(page, 'Key signatures').click();
	await expect(page).toHaveURL(/\/key-signatures$/);
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('the open mobile menu fits inside the viewport at 320 pixels', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 667 });
	await page.goto('/chord-training');
	const toggle = navigation(page).getByRole('button', { name: 'Navigation menu' });
	await toggle.click();
	await expect(link(page, 'Fretboard')).toBeVisible();
	const panelId = await toggle.getAttribute('aria-controls');
	const panel = page.locator(`[id="${panelId}"]`);
	await expect(panel).toHaveAttribute('data-cinder-position-ready', 'true');
	await expect
		.poll(() =>
			panel.evaluate((element) => {
				const bounds = element.getBoundingClientRect();
				return bounds.left >= 0 && bounds.right <= window.innerWidth;
			})
		)
		.toBe(true);
});

test('every page is one link away, names itself, and has its own sharing details', async ({
	page
}) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/ear-training');
	await expect(link(page, 'Hemitone')).toBeVisible();
	for (const [name, path, title] of PAGES) {
		await link(page, name).click();
		await expect(page).toHaveURL(path);
		await expect(link(page, name)).toHaveAttribute('aria-current', 'page');
		await expect(page).toHaveTitle(`${title}, Hemitone`);
		await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
		// Progress explains itself; every tool has a short explanation under it.
		await expect(page.getByRole('heading', { level: 2, name: /^How / })).toHaveCount(
			path === '/progress' ? 0 : 1
		);
		for (const property of ['og:title', 'og:description', 'og:image'])
			await expect(page.locator(`meta[property="${property}"]`)).toHaveCount(1);
		await expect(page.locator('meta[name="description"]')).toHaveCount(1);
		if (path === '/progress') {
			await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
			await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
		} else {
			await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
			await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
				'href',
				`https://hemitone.app${path}`
			);
		}
	}
	expect(errors).toEqual([]);
});

test('home says what Hemitone is and leads to every tool', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveTitle('Hemitone: free ear training and fretboard practice');
	await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
		'href',
		'https://hemitone.app/'
	);
	const described = await page.locator('script[type="application/ld+json"]').textContent();
	expect(
		JSON.parse(described!)['@graph'].map((entry: { '@type': string }) => entry['@type'])
	).toEqual(['WebSite', 'WebApplication']);
	const card = (name: string) =>
		page
			.getByRole('main')
			.getByRole('listitem')
			.getByRole('link', { name: new RegExp(`^${name}`) });
	for (const [name, path] of SEARCHED) await expect(card(name)).toHaveAttribute('href', path);
	await card('Ear training').click();
	await expect(page).toHaveURL('/ear-training');
	await link(page, 'Hemitone').click();
	await expect(page).toHaveURL('/');
});

test('search engines get one address per page, whatever its settings, and skip missing pages', async ({
	page,
	request
}) => {
	await page.goto('/ear-training?seed=1');
	await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
		'href',
		'https://hemitone.app/ear-training'
	);
	const missing = await request.get('/no-such-page');
	expect(missing.status()).toBe(404);
	expect(await missing.text()).toContain('<meta name="robots" content="noindex"');
});

test('the sitemap lists the pages worth searching for, and robots.txt points to it', async ({
	request
}) => {
	const sitemap = await (await request.get('/sitemap.xml')).text();
	const addresses = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
	expect(addresses.sort()).toEqual(
		['/', ...SEARCHED.map(([, path]) => path)].map((path) => `https://hemitone.app${path}`).sort()
	);
	expect(await (await request.get('/robots.txt')).text()).toBe(
		'User-agent: *\nAllow: /\n\nSitemap: https://hemitone.app/sitemap.xml\n'
	);
});

test('a link works in a tab left open while a new version was deployed', async ({ page }) => {
	await page.goto('/ear-training');
	// Each build names its files afresh, so the file this tab asks for is no longer there.
	const missing = page.waitForResponse(
		(response) => response.url().includes('/_assets/entries/node-') && response.status() === 404
	);
	await page.route('**/_assets/entries/node-*.js', (route) => route.fulfill({ status: 404 }), {
		times: 1
	});
	await link(page, 'Chord training').click();
	await missing;
	await expect(page).toHaveURL('/chord-training');
	await expect(link(page, 'Chord training')).toHaveAttribute('aria-current', 'page');
});
