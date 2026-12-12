import { describe, it, expect } from 'vitest';
import { requireAuth } from './requireAuth';

function locals(user: App.Locals['user']): App.Locals {
	return { user, session: null, requestId: 'test' };
}

function catchRedirect(fn: () => void): { status?: number; location?: string } {
	try {
		fn();
	} catch (error) {
		return error as { status?: number; location?: string };
	}
	throw new Error('expected requireAuth to redirect');
}

describe('requireAuth', () => {
	it('does nothing for a signed-in user', () => {
		const value = locals({
			id: 'u1',
			email: 'a@example.com',
			name: 'A',
			isAdmin: false
		});
		expect(() => requireAuth(value)).not.toThrow();
	});

	it('redirects anonymous visitors to login', () => {
		const redirect = catchRedirect(() => requireAuth(locals(null)));
		expect(redirect.status).toBe(303);
		expect(redirect.location).toBe('/auth/login');
	});

	it('keeps the current path as the next parameter', () => {
		const redirect = catchRedirect(() =>
			requireAuth(locals(null), new URL('http://localhost:3021/journeys/7?tab=map'))
		);
		expect(redirect.location).toBe('/auth/login?next=%2Fjourneys%2F7');
	});
});
