import { test, expect } from '@playwright/test';

// The OAuth start and the callback's rejection paths run without credentials
// and without a database.
test.describe('Google OAuth', () => {
	test('start redirects to Google with PKCE and stores state cookies', async ({ request }) => {
		const response = await request.get('/auth/login/google?next=%2Fjourneys%2F7', {
			maxRedirects: 0
		});
		expect(response.status()).toBe(302);

		const location = new URL(response.headers()['location']);
		expect(location.hostname).toBe('accounts.google.com');
		expect(location.searchParams.get('code_challenge')).toBeTruthy();
		expect(location.searchParams.get('code_challenge_method')).toBe('S256');

		const setCookie = response.headers()['set-cookie'] ?? '';
		expect(setCookie).toContain('google_oauth_state=');
		expect(setCookie).toContain('google_code_verifier=');
	});

	test('callback without parameters is rejected', async ({ request }) => {
		const response = await request.get('/auth/callback/google', { maxRedirects: 0 });
		expect(response.status()).toBe(400);
		expect(await response.text()).toBe('Invalid request');
	});

	test('callback with a mismatched state is rejected', async ({ request }) => {
		const start = await request.get('/auth/login/google', { maxRedirects: 0 });
		const cookies = (start.headers()['set-cookie'] ?? '')
			.split('\n')
			.join('; ')
			.split('; ')
			.filter((part) => part.startsWith('google_'))
			.map((part) => part.split(';')[0])
			.join('; ');

		const response = await request.get('/auth/callback/google?code=abc&state=forged', {
			headers: { cookie: cookies },
			maxRedirects: 0
		});
		expect(response.status()).toBe(400);
		expect(await response.text()).toBe('Invalid state');
	});
});
