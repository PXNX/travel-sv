import { db } from '#lib/server/db';
import { appEvents } from '#lib/server/schema';
import { and, desc, eq, gte, lt, sql } from 'drizzle-orm';

const WINDOW_DAYS = 7;
const RETENTION_DAYS = 30;

export const load = async () => {
	const since = new Date(Date.now() - WINDOW_DAYS * 86_400_000);
	const cutoff = new Date(Date.now() - RETENTION_DAYS * 86_400_000);

	const [byDay, upstreams, requestPaths, recentErrors, kindTotals] = await Promise.all([
		db
			.select({
				day: sql<string>`to_char(date_trunc('day', ${appEvents.createdAt}), 'YYYY-MM-DD')`,
				kind: appEvents.kind,
				total: sql<number>`count(*)::int`
			})
			.from(appEvents)
			.where(gte(appEvents.createdAt, since))
			.groupBy(sql`1, 2`)
			.orderBy(sql`1`),
		db
			.select({
				name: appEvents.name,
				calls: sql<number>`count(*)::int`,
				failures: sql<number>`count(*) filter (where ${appEvents.status} is null or ${appEvents.status} >= 400)::int`,
				avgMs: sql<number>`coalesce(avg(${appEvents.durationMs}), 0)::int`,
				maxMs: sql<number>`coalesce(max(${appEvents.durationMs}), 0)::int`
			})
			.from(appEvents)
			.where(and(eq(appEvents.kind, 'upstream'), gte(appEvents.createdAt, since)))
			.groupBy(appEvents.name)
			.orderBy(desc(sql`count(*)`))
			.limit(10),
		db
			.select({
				name: appEvents.name,
				calls: sql<number>`count(*)::int`,
				avgMs: sql<number>`coalesce(avg(${appEvents.durationMs}), 0)::int`,
				maxMs: sql<number>`coalesce(max(${appEvents.durationMs}), 0)::int`
			})
			.from(appEvents)
			.where(and(eq(appEvents.kind, 'request'), gte(appEvents.createdAt, since)))
			.groupBy(appEvents.name)
			.orderBy(desc(sql`max(${appEvents.durationMs})`))
			.limit(10),
		db
			.select({
				id: appEvents.id,
				name: appEvents.name,
				status: appEvents.status,
				path: appEvents.path,
				requestId: appEvents.requestId,
				meta: appEvents.meta,
				createdAt: appEvents.createdAt
			})
			.from(appEvents)
			.where(eq(appEvents.kind, 'error'))
			.orderBy(desc(appEvents.createdAt))
			.limit(20),
		db
			.select({
				events: sql<number>`count(*)::int`,
				errors: sql<number>`count(*) filter (where ${appEvents.kind} = 'error')::int`,
				slowRequests: sql<number>`count(*) filter (where ${appEvents.kind} = 'request')::int`,
				upstreamFailures: sql<number>`count(*) filter (where ${appEvents.kind} = 'upstream')::int`
			})
			.from(appEvents)
			.where(gte(appEvents.createdAt, since))
	]);

	// Best-effort retention: the admin view is the only reader, so prune here.
	void (async () => {
		try {
			await db.delete(appEvents).where(lt(appEvents.createdAt, cutoff));
		} catch (error) {
			console.error('telemetry retention failed', error);
		}
	})();

	const totals = {
		events: kindTotals[0]?.events ?? 0,
		errors: kindTotals[0]?.errors ?? 0,
		slowRequests: kindTotals[0]?.slowRequests ?? 0,
		upstreamFailures: kindTotals[0]?.upstreamFailures ?? 0
	};

	return {
		windowDays: WINDOW_DAYS,
		byDay,
		upstreams,
		requestPaths,
		recentErrors: recentErrors.map((row) => ({
			...row,
			createdAt: row.createdAt.toISOString()
		})),
		totals
	};
};
