import { validateSessionToken } from '#lib/server/auth';
import { logRequest, recordEvent, waitUntilOf, SLOW_REQUEST_MS } from '#lib/server/telemetry';
import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';

export const handle: Handle = async ({ event, resolve }) => {
	const start = performance.now();
	event.locals.requestId =
		event.request.headers.get('x-request-id')?.slice(0, 128) || crypto.randomUUID();
	const token = event.cookies.get('session');

	if (token) {
		try {
			const result = await validateSessionToken(token);
			if (result) {
				event.locals.user = result.user;
				event.locals.session = result.session;
			}
		} catch (error) {
			// A database outage must not take down public pages: log it and
			// continue as an anonymous visitor instead of returning a 500.
			console.error(
				`[request ${event.locals.requestId}] session validation failed; continuing anonymously`,
				error
			);
		}
	}

	if (!event.locals.user) {
		event.locals.user = null;
		event.locals.session = null;
	}

	const response = await resolve(event);
	const durationMs = performance.now() - start;

	response.headers.set('x-request-id', event.locals.requestId);
	response.headers.append('Server-Timing', `app;dur=${durationMs.toFixed(1)}`);
	logRequest({
		requestId: event.locals.requestId,
		method: event.request.method,
		path: event.url.pathname,
		status: response.status,
		durationMs,
		userId: event.locals.user?.id ?? null
	});

	// Keep slow and failed requests for the admin view; normal traffic only hits the logs.
	if (durationMs >= SLOW_REQUEST_MS || response.status >= 500) {
		recordEvent(
			{
				kind: 'request',
				name: `${event.request.method} ${event.url.pathname}`,
				status: response.status,
				durationMs,
				path: event.url.pathname,
				requestId: event.locals.requestId
			},
			waitUntilOf(event.platform)
		);
	}

	return response;
};

export const handleError: HandleServerError = ({ error, event, kind }) => {
	const requestId = event.locals.requestId || crypto.randomUUID();
	const err = (error ?? {}) as {
		name?: unknown;
		message?: unknown;
		stack?: unknown;
		cause?: unknown;
		code?: unknown;
		status?: unknown;
	};
	const name = String(err.name ?? 'UnknownError');
	const code = String(err.code ?? '');
	const cause = String(err.cause ?? '');
	const status = typeof err.status === 'number' ? err.status : 500;
	console.error(`[request ${requestId}] ${event.request.method} ${event.url.pathname} failed`, {
		kind,
		status,
		name,
		message: err.message ?? String(error),
		code: err.code,
		cause: err.cause,
		stack: err.stack
	});

	recordEvent(
		{
			kind: 'error',
			name: name.slice(0, 80),
			status,
			path: event.url.pathname,
			requestId,
			meta: { kind, message: String(err.message ?? '').slice(0, 400), code, cause }
		},
		waitUntilOf(event.platform)
	);

	// A short, safe category — never expose raw messages or stack traces to the client.
	const hint = /ECONNREFUSED|ENOTFOUND|postgres|database/i.test(`${name} ${code} ${cause}`)
		? 'The service could not reach its database.'
		: status === 404
			? 'That page does not exist.'
			: status === 503 || /timeout|unavailable|fetch failed/i.test(name)
				? 'An upstream service is temporarily unavailable.'
				: 'An unexpected server error occurred.';

	return { requestId, hint };
};
