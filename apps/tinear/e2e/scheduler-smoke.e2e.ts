import { expect, test } from '@playwright/test';

test('scheduler-smoke redirects to ear training in production', async ({ page }) => {
	const response = await page.request.get('/scheduler-smoke', { maxRedirects: 0 });

	expect(response.status()).toBe(307);
	expect(new URL(response.headers().location ?? '', response.url()).pathname).toBe('/ear-training');
});
