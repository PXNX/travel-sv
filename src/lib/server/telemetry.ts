import { db } from './db';
import { appEvents } from './schema';

/**
 * Small, dependency-free telemetry for a serverless deployment: structured
 * JSON log lines for the platform log viewer, plus a bounded set of notable
 * events persisted in Postgres so the admin page has something durable to
 * aggregate. Writes are fire-and-forget and can never fail a request.
 */

export type EventKind = 'request' | 'error' | 'upstream';

export interface AppEvent {
	kind: EventKind;
	/** Route path for requests, error name for errors, service name for upstreams. */
	name: string;
	status?: number | null;
	durationMs?: number | null;
	path?: string | null;
	requestId?: string | null;
	meta?: Record<string, unknown> | null;
}

/** Requests slower than this are kept for the admin view. */
export const SLOW_REQUEST_MS = 3000;
/** Upstream calls slower than this are logged and kept even when they succeed. */
export const SLOW_UPSTREAM_MS = 3000;

type WaitUntil = (promise: Promise<unknown>) => void;

/** Pull `waitUntil` out of the platform context when the host offers it. */
export function waitUntilOf(platform: unknown): WaitUntil | undefined {
	const context = (platform as { context?: { waitUntil?: WaitUntil } } | undefined)?.context;
	return context?.waitUntil?.bind(context);
}

/** One JSON line per request: the only place 4xx responses become visible. */
export function logRequest(entry: {
	requestId: string;
	method: string;
	path: string;
	status: number;
	durationMs: number;
	userId?: string | null;
}): void {
	console.log(
		JSON.stringify({
			type: 'request',
			requestId: entry.requestId,
			method: entry.method,
			path: entry.path,
			status: entry.status,
			ms: Math.round(entry.durationMs),
			userId: entry.userId ?? null
		})
	);
}

/** Persist one notable event without blocking the request or ever throwing. */
export function recordEvent(event: AppEvent, waitUntil?: WaitUntil): void {
	const write = (async () => {
		try {
			await db.insert(appEvents).values({
				kind: event.kind,
				name: event.name.slice(0, 200),
				status: event.status ?? null,
				durationMs: event.durationMs != null ? Math.round(event.durationMs) : null,
				path: event.path?.slice(0, 300) ?? null,
				requestId: event.requestId?.slice(0, 128) ?? null,
				meta: event.meta ? JSON.stringify(event.meta).slice(0, 2000) : null
			});
		} catch (error) {
			// Telemetry must never amplify an outage - especially not a database one.
			console.error('telemetry write failed', error);
		}
	})();
	if (waitUntil) {
		try {
			waitUntil(write);
		} catch {
			// Host without a usable waitUntil: the write may be dropped on shutdown.
		}
	}
}

/**
 * `fetch` with timing for one upstream service. Failures and slow calls are
 * logged (and the failures kept by the caller through recordEvent where
 * relevant); successful fast calls stay quiet so logs remain readable.
 */
export async function fetchUpstream(
	name: string,
	input: string | URL | Request,
	init?: RequestInit
): Promise<Response> {
	const start = performance.now();
	try {
		const response = await fetch(input, init);
		const durationMs = performance.now() - start;
		logUpstream({ upstream: name, ok: response.ok, status: response.status, ms: durationMs });
		if (!response.ok || durationMs >= SLOW_UPSTREAM_MS) {
			recordEvent({
				kind: 'upstream',
				name,
				status: response.status,
				durationMs
			});
		}
		return response;
	} catch (error) {
		const durationMs = performance.now() - start;
		const errorName = error instanceof Error ? error.name : String(error);
		logUpstream({ upstream: name, ok: false, ms: durationMs, error: errorName });
		recordEvent({ kind: 'upstream', name, durationMs, meta: { error: errorName } });
		throw error;
	}
}

function logUpstream(entry: {
	upstream: string;
	ok: boolean;
	status?: number;
	ms: number;
	error?: string;
}): void {
	const ms = Math.round(entry.ms);
	const slow = ms >= SLOW_UPSTREAM_MS;
	if (entry.ok && !slow) return;
	const line = JSON.stringify({ type: 'upstream', ...entry, ms, slow });
	if (entry.ok) console.warn(line);
	else console.error(line);
}
