import { db } from './db';
import { journeys, stops, segments } from './schema';
import { eq, asc, inArray } from 'drizzle-orm';
import { computeSegment } from './computeSegment';
import { mapLimit } from './concurrency';
import { planSegmentRecompute } from './segmentPlanning';

// Each segment triggers several upstream routing/transit requests, so keep the
// number of journeys' worth of requests in flight small and polite.
const SEGMENT_CONCURRENCY = 3;

export interface RecomputeOptions {
	/**
	 * Stops whose coordinates changed. Only pairs touching one of them are
	 * recomputed; pass an empty list after a delete/reorder, where remaining
	 * pairs keep their valid segments and new adjacencies have none yet.
	 * Omit to force a full recompute.
	 */
	affectedStopIds?: Iterable<number>;
}

/**
 * Recompute the segments of a journey that need it after a stop
 * add/update/delete/reorder. Preserves the user-chosen mode for each stop-pair
 * that already had a segment.
 */
export async function recomputeSegments(
	journeyId: number,
	options: RecomputeOptions = {}
): Promise<void> {
	// The three reads are independent - one round trip each, all in flight.
	const [journeyRows, orderedStops, existingSegments] = await Promise.all([
		db.select().from(journeys).where(eq(journeys.id, journeyId)).limit(1),
		db.select().from(stops).where(eq(stops.journeyId, journeyId)).orderBy(asc(stops.orderIndex)),
		db
			.select({
				id: segments.id,
				fromStopId: segments.fromStopId,
				toStopId: segments.toStopId,
				mode: segments.mode,
				travelDurationMinutes: segments.travelDurationMinutes
			})
			.from(segments)
			.where(eq(segments.journeyId, journeyId))
	]);

	const journey = journeyRows[0];
	const minimumTransferMinutes = journey?.minimumTransferMinutes ?? 5;
	const deutschlandticketOnly = journey?.deutschlandticketOnly ?? true;

	if (orderedStops.length < 2) {
		if (existingSegments.length > 0) {
			await db.delete(segments).where(eq(segments.journeyId, journeyId));
		}
		return;
	}

	const planned = planSegmentRecompute(
		orderedStops as never,
		existingSegments,
		options.affectedStopIds
	);

	// Compute fresh segments only for changed pairs. Existing segments remain in place until
	// a confirmed replacement succeeds, so an unavailable transit provider cannot erase a route.
	// The pairs are independent, so run a few at a time instead of one after another.
	const toCompute = planned.filter((pair) => pair.needsCompute);
	await mapLimit(toCompute, SEGMENT_CONCURRENCY, async ({ from, to, mode }) => {
		try {
			await computeSegment(
				from,
				to,
				journeyId,
				mode,
				minimumTransferMinutes,
				deutschlandticketOnly,
				mode === 'transit' ? { requireConfirmed: true } : {}
			);
		} catch (err) {
			console.error(`Segment ${from.id}→${to.id} failed:`, err);
		}
	});

	const activePairs = new Set(planned.map(({ from, to }) => `${from.id}-${to.id}`));
	const staleSegmentIds = existingSegments
		.filter((segment) => !activePairs.has(`${segment.fromStopId}-${segment.toStopId}`))
		.map((segment) => segment.id);
	if (staleSegmentIds.length > 0) {
		await db.delete(segments).where(inArray(segments.id, staleSegmentIds));
	}
}
