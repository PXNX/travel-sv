import { error, fail, redirect } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { db } from '#lib/server/db';
import { journeys, stops, segments, users } from '#lib/server/schema';
import { eq, asc } from 'drizzle-orm';

export const load: PageServerLoad = async ({ params }) => {
	const [journey] = await db
		.select()
		.from(journeys)
		.where(eq(journeys.shareToken, params.shareToken));

	if (!journey || !journey.isPublic) throw error(404, 'Journey not found');

	const [owner, journeyStops, rawSegments] = await Promise.all([
		db
			.select()
			.from(users)
			.where(eq(users.id, journey.ownerId))
			.then((rows) => rows[0]),
		db.select().from(stops).where(eq(stops.journeyId, journey.id)).orderBy(asc(stops.orderIndex)),
		db.select().from(segments).where(eq(segments.journeyId, journey.id))
	]);

	const journeySegments = rawSegments.map((s) => ({
		...s,
		transitLegs: s.transitLegs ? JSON.parse(s.transitLegs) : null,
		walkGeometry: s.walkGeometry ? JSON.parse(s.walkGeometry) : null,
		driveGeometry: s.driveGeometry ? JSON.parse(s.driveGeometry) : null,
		transitGeometry: s.transitGeometry ? JSON.parse(s.transitGeometry) : null
	}));

	return {
		journey: {
			...journey,
			startDatetime: journey.startDatetime?.toISOString() ?? null,
			createdAt: journey.createdAt.toISOString(),
			updatedAt: journey.updatedAt.toISOString(),
			ownerName: owner?.displayName ?? 'Unknown'
		},
		stops: journeyStops,
		segments: journeySegments
	};
};

export const actions = {
	import: async ({ params, locals }) => {
		if (!locals.user) return fail(401, { error: 'Sign in to import' });

		// Find the source journey
		const [source] = await db
			.select()
			.from(journeys)
			.where(eq(journeys.shareToken, params.shareToken));

		if (!source || !source.isPublic) return fail(404, { error: 'Not found' });

		// Both source reads only depend on the source journey - load them together.
		const [sourceStops, sourceSegments] = await Promise.all([
			db.select().from(stops).where(eq(stops.journeyId, source.id)).orderBy(asc(stops.orderIndex)),
			db.select().from(segments).where(eq(segments.journeyId, source.id))
		]);

		// Copy the journey, stops and segments in one transaction: a failure halfway
		// through must not leave an empty half-imported journey behind.
		const newJourneyId = await db.transaction(async (tx) => {
			const [newJourney] = await tx
				.insert(journeys)
				.values({
					ownerId: locals.user!.id,
					title: `${source.title} (Copy)`,
					description: source.description,
					startDatetime: source.startDatetime
				})
				.returning();

			// Build the old→new stop ID mapping with one insert instead of one per stop.
			const stopIdMap = new Map<number, number>();
			if (sourceStops.length > 0) {
				const insertedStops = await tx
					.insert(stops)
					.values(
						sourceStops.map((s) => ({
							journeyId: newJourney.id,
							name: s.name,
							lat: s.lat,
							lon: s.lon,
							orderIndex: s.orderIndex,
							stayDurationMinutes: s.stayDurationMinutes,
							notes: s.notes
						}))
					)
					.returning();

				// RETURNING order is not guaranteed, so match through orderIndex. A queue per
				// index keeps every source stop mapped to a distinct new row even if the old
				// data contains duplicate indexes.
				const newIdsByOrder = new Map<number, number[]>();
				for (const stop of insertedStops) {
					const queue = newIdsByOrder.get(stop.orderIndex);
					if (queue) queue.push(stop.id);
					else newIdsByOrder.set(stop.orderIndex, [stop.id]);
				}
				for (const s of sourceStops) {
					const newId = newIdsByOrder.get(s.orderIndex)?.shift();
					if (newId !== undefined) stopIdMap.set(s.id, newId);
				}
			}

			// Deep-copy segments (preserves transit selections, geometry, etc.)
			const segmentRows = sourceSegments.flatMap((seg) => {
				const fromStopId = stopIdMap.get(seg.fromStopId);
				const toStopId = stopIdMap.get(seg.toStopId);
				if (fromStopId === undefined || toStopId === undefined) return [];

				return [
					{
						journeyId: newJourney.id,
						fromStopId,
						toStopId,
						mode: seg.mode,
						distanceM: seg.distanceM,
						elevationUpM: seg.elevationUpM,
						elevationDownM: seg.elevationDownM,
						travelDurationMinutes: seg.travelDurationMinutes,
						transitSummary: seg.transitSummary,
						transitLegs: seg.transitLegs,
						walkToStationMin: seg.walkToStationMin,
						walkFromStationMin: seg.walkFromStationMin,
						transfers: seg.transfers,
						walkGeometry: seg.walkGeometry,
						driveGeometry: seg.driveGeometry,
						transitGeometry: seg.transitGeometry
					}
				];
			});
			if (segmentRows.length > 0) await tx.insert(segments).values(segmentRows);

			return newJourney.id;
		});

		redirect(303, `/journeys/${newJourneyId}`);
	}
} satisfies Actions;
