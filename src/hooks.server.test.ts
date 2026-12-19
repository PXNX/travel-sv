import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#lib/server/auth', () => ({ validateSessionToken: vi.fn() }));

vi.mock('#lib/server/telemetry', () => ({
	logRequest: vi.fn(),
	recordEvent: vi.fn(),
	waitUntilOf: () => undefined,
	SLOW_REQUEST_MS: 3000
}));

import { handle, handleError } from './hooks.server';
import { validateSessionToken } from '#lib/server/auth';
import { logRequest, recordEvent } from '#lib/server/telemetry';

const mockValidate = vi.mocked(validateSessionToken);

function makeEvent(options: { cookie?: string; header?: string; pathname?: string } = {}) {
	const request = new Request(`http://localhost${options.pathname ?? '/x'}`, {
		headers: options.header ? { 'x-request-id': options.header } : {}
	});
	return {
		request,
		url: new URL(request.url),
		cookies: { get: (name: string) => (name === 'session' ? (options.cookie ?? null) : null) },
		locals: {} as App.Locals,
		platform: undefined
	};
}

const resolveOk = () => Promise.resolve(new Response('ok', { status: 200 }));

beforeEach(() => {
	vi.clearAllMocks();
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe('handle', () => {
	it('reuses and truncates an incoming request id', async () => {
		const event = makeEvent({ header: 'a'.repeat(200) });
		await handle({ event: event as never, resolve: resolveOk });
		expect(event.locals.requestId).toHaveLength(128);
	});

	it('generates a request id when none is sent', async () => {
		const event = makeEvent();
		await handle({ event: event as never, resolve: resolveOk });
		expect(event.locals.requestId).toMatch(/^[0-9a-f-]{36}$/);
	});

	it('continues anonymously when session validation throws', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		mockValidate.mockRejectedValueOnce(new Error('database down'));
		const event = makeEvent({ cookie: 'token' });

		const response = await handle({ event: event as never, resolve: resolveOk });

		expect(response.status).toBe(200);
		expect(event.locals.user).toBeNull();
		expect(event.locals.session).toBeNull();
	});

	it('attaches the request id and timing headers and logs the request', async () => {
		const event = makeEvent();
		const response = await handle({ event: event as never, resolve: resolveOk });

		expect(response.headers.get('x-request-id')).toBe(event.locals.requestId);
		expect(response.headers.get('Server-Timing')).toMatch(/^app;dur=\d+(\.\d+)?$/);
		expect(logRequest).toHaveBeenCalledWith(
			expect.objectContaining({ requestId: event.locals.requestId, status: 200 })
		);
		expect(recordEvent).not.toHaveBeenCalled();
	});

	it('keeps failed requests for the admin view', async () => {
		const event = makeEvent({ pathname: '/broken' });
		await handle({
			event: event as never,
			resolve: () => Promise.resolve(new Response('', { status: 500 }))
		});

		expect(recordEvent).toHaveBeenCalledWith(
			expect.objectContaining({ kind: 'request', status: 500, path: '/broken' }),
			undefined
		);
	});
});

describe('handleError', () => {
	const event = () => makeEvent({ pathname: '/journeys/1' });
	// handleError is synchronous here, but its public type allows void or a promise.
	const runError = (error: unknown, ev = event()) =>
		handleError({ error, event: ev as never, kind: 'unknown' }) as {
			hint?: string;
			requestId?: string;
		};

	beforeEach(() => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
	});

	it('maps database failures to a database hint', () => {
		const error = Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
		const result = runError(error);
		expect(result.hint).toBe('The service could not reach its database.');
	});

	it('maps 404 to the page hint', () => {
		const error = Object.assign(new Error('Not found'), { status: 404 });
		const result = runError(error);
		expect(result.hint).toBe('That page does not exist.');
	});

	it('maps 503 and timeouts to the upstream hint', () => {
		const unavailable = Object.assign(new Error('Service unavailable'), { status: 503 });
		expect(runError(unavailable).hint).toBe('An upstream service is temporarily unavailable.');

		const timeout = Object.assign(new Error('The operation timed out'), { name: 'TimeoutError' });
		expect(runError(timeout).hint).toBe('An upstream service is temporarily unavailable.');
	});

	it('falls back to a generic hint and never exposes the raw message', () => {
		const result = runError(new Error('secret internal detail'));
		expect(result.hint).toBe('An unexpected server error occurred.');
		expect(JSON.stringify(result)).not.toContain('secret internal detail');
		expect(result.requestId).toBeTruthy();
	});

	it('records the error for the admin view', () => {
		runError(new Error('boom'));
		expect(recordEvent).toHaveBeenCalledWith(
			expect.objectContaining({ kind: 'error', path: '/journeys/1', status: 500 }),
			undefined
		);
	});
});
