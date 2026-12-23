import { test as base, type Page } from '@playwright/test';

export { expect, type Page } from '@playwright/test';

/**
 * Pages arrive rendered by the server, so a test can click a control before the page's JavaScript
 * has attached to it, and the click is lost. The layout enables the menu button once it mounts, so
 * every load waits for that.
 */
async function untilInteractive(page: Page): Promise<void> {
	await page.waitForFunction(() =>
		document.querySelector('button[aria-label="Navigation menu"]')?.matches(':enabled')
	);
}

export const test = base.extend({
	page: async ({ page }, use) => {
		const goto = page.goto.bind(page);
		const reload = page.reload.bind(page);
		page.goto = async (...parameters) => {
			const response = await goto(...parameters);
			await untilInteractive(page);
			return response;
		};
		page.reload = async (...parameters) => {
			const response = await reload(...parameters);
			await untilInteractive(page);
			return response;
		};
		await use(page);
	}
});
