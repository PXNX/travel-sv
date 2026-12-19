import { test, expect } from '@playwright/test';

// Public surfaces that need no credentials, database or auth setup.
test.describe('Public pages', () => {
	test('login page offers Google sign-in and keeps the next target', async ({ page }) => {
		await page.goto('/auth/login?next=/journeys/7');
		await expect(page.getByRole('heading', { name: /Every route/ })).toBeVisible();
		await expect(page.getByRole('link', { name: /Continue with Google/ })).toHaveAttribute(
			'href',
			'/auth/login/google?next=%2Fjourneys%2F7'
		);
		await expect(page.getByRole('link', { name: 'privacy policy' })).toHaveAttribute(
			'href',
			'/privacy-policy'
		);
	});

	test('unknown route renders a 404 whose request id matches the response header', async ({
		page
	}) => {
		const response = await page.goto('/definitely-not-a-page');
		expect(response?.status()).toBe(404);
		const requestId = response?.headers()['x-request-id'];
		expect(requestId).toBeTruthy();

		await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
		await expect(page.getByText('That page does not exist.')).toBeVisible();
		await expect(page.getByText(`request: ${requestId}`)).toBeVisible();
	});

	test('api env answers with a no-store health signal', async ({ request }) => {
		const response = await request.get('/api/env');
		expect(response.status()).toBe(200);
		expect(response.headers()['cache-control']).toBe('no-store');
		expect(await response.json()).toEqual({ ok: true, app: 'travel-planner' });
	});

	test('prerendered pages render their content', async ({ page }) => {
		await page.goto('/changelog');
		await expect(page.getByRole('heading', { level: 1, name: 'Changelog' })).toBeVisible();
		await expect(page.locator('main, section').first()).toContainText(/\w+/);

		await page.goto('/privacy-policy');
		await expect(page.getByRole('heading', { name: 'Privacy Policy' })).toBeVisible();
		await expect(page.getByRole('heading', { name: /Data controller/ })).toBeVisible();
	});

	test('anonymous visitors are redirected to login from app pages', async ({ page }) => {
		await page.goto('/journeys/1');
		await expect(page).toHaveURL(/\/auth\/login\?next=/);
		await page.goto('/admin');
		await expect(page).toHaveURL(/\/auth\/login\?next=%2Fadmin/);
	});
});
