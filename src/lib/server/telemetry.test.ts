import { afterEach, describe, expect, it, vi } from 'vitest';

// The telemetry module must never touch a real database in tests: stub the
// insert chain so recordEvent resolves instead of failing a connection.
vi.mock('./db', () => {
	const values = vi.fn(() => Promise.resolve());
	const insert = vi.fn(() => ({ values }));
	return { db: { insert } };
});

import { fetchUpstream, logRequest, waitUntilOf } from './telemetry';

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe('waitUntilOf', () => {
	it('returns undefined without a platform context', () => {
		expect(waitUntilOf(undefined)).toBeUndefined();
		expect(waitUntilOf({})).toBeUndefined();
		expect(waitUntilOf({ context: {} })).toBeUndefined();
	});

	it('binds the platform waitUntil function', () => {
		const waitUntil = vi.fn();
		const context = { waitUntil };
		const bound = waitUntilOf({ context });
		bound?.(Promise.resolve());
		expect(waitUntil).toHaveBeenCalledOnce();
	});
});

describe('logRequest', () => {
	it('emits one JSON line with a rounded duration', () => {
		const log = vi.spyOn(console, 'log').mockImplementation(() => {});
		logRequest({
			requestId: 'req-1',
			method: 'GET',
			path: '/journeys/1',
			status: 200,
			durationMs: 12.6,
			userId: 'user-1'
		});

		expect(log).toHaveBeenCalledOnce();
		expect(JSON.parse(log.mock.calls[0][0] as string)).toEqual({
			type: 'request',
			requestId: 'req-1',
			method: 'GET',
			path: '/journeys/1',
			status: 200,
			ms: 13,
			userId: 'user-1'
		});
	});
});

describe('fetchUpstream', () => {
	it('passes fast successful calls through without logging', async () => {
		const response = new Response('{}', { status: 200 });
		const fetchMock = vi.fn(() => Promise.resolve(response));
		vi.stubGlobal('fetch', fetchMock);
		const log = vi.spyOn(console, 'log').mockImplementation(() => {});
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});

		await expect(fetchUpstream('osrm-foot', 'https://example.test/route')).resolves.toBe(response);
		expect(fetchMock).toHaveBeenCalledOnce();
		expect(log).not.toHaveBeenCalled();
		expect(warn).not.toHaveBeenCalled();
		expect(error).not.toHaveBeenCalled();
	});

	it('logs and keeps a failed HTTP response but still returns it', async () => {
		const response = new Response('boom', { status: 502 });
		vi.stubGlobal(
			'fetch',
			vi.fn(() => Promise.resolve(response))
		);
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});

		await expect(fetchUpstream('hafas', 'https://example.test/journeys')).resolves.toBe(response);
		expect(error).toHaveBeenCalledOnce();
		expect(JSON.parse(error.mock.calls[0][0] as string)).toMatchObject({
			type: 'upstream',
			upstream: 'hafas',
			ok: false,
			status: 502
		});
	});

	it('logs and rethrows network failures', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(() => Promise.reject(new TypeError('fetch failed')))
		);
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});

		await expect(fetchUpstream('transitous', 'https://example.test/plan')).rejects.toThrow(
			'fetch failed'
		);
		expect(JSON.parse(error.mock.calls[0][0] as string)).toMatchObject({
			type: 'upstream',
			upstream: 'transitous',
			ok: false,
			error: 'TypeError'
		});
	});
});
