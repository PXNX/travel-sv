import { db } from './db';
import { journeys, stops, segments } from './schema';
import { and, eq, asc, count, inArray } from 'drizzle-orm';

type JourneyRow = typeof journeys.$inferSelect;
/** Only the stop fields the derived facts need - segment geometry stays in the database. */
type StopFacts = Pick<
	typeof stops.$inferSelect,
	'journeyId' | 'name' | 'lat' | 'lon' | 'stayDurationMinutes'
>;
type SegmentFacts = Pick<typeof segments.$inferSelect, 'journeyId' | 'travelDurationMinutes'>;

/** A journey plus the derived facts the register, archive and map views show. */
function withDerivedFacts(
	journey: JourneyRow,
	journeyStops: StopFacts[],
	journeySegments: SegmentFacts[]
) {
	const firstStop = journeyStops[0] ?? null;
	const lastStop = journeyStops.length > 1 ? journeyStops[journeyStops.length - 1] : null;
	let totalDurationMinutes = 0;
	for (const stop of journeyStops) totalDurationMinutes += stop.stayDurationMinutes ?? 0;
	for (const segment of journeySegments) totalDurationMinutes += segment.travelDurationMinutes ?? 0;

	return {
		...journey,
		startDatetime: journey.startDatetime?.toISOString() ?? null,
		createdAt: journey.createdAt.toISOString(),
		updatedAt: journey.updatedAt.toISOString(),
		firstStopName: firstStop?.name ?? null,
		lastStopName: lastStop?.name ?? null,
		stopCount: journeyStops.length,
		totalDurationMinutes,
		stopCoords: journeyStops.map((stop) => ({ lat: stop.lat, lon: stop.lon }))
	};
}

/**
 * Attach the derived facts to a list of journeys. Loads the stops and segments of
 * all of them in two queries instead of doing two queries per journey.
 */
export async function withJourneyFacts(list: JourneyRow[]) {
	if (list.length === 0) return [];
	const ids = list.map((journey) => journey.id);

	const [allStops, allSegments] = await Promise.all([
		db
			.select({
				journeyId: stops.journeyId,
				name: stops.name,
				lat: stops.lat,
				lon: stops.lon,
				stayDurationMinutes: stops.stayDurationMinutes
			})
			.from(stops)
			.where(inArray(stops.journeyId, ids))
			.orderBy(asc(stops.journeyId), asc(stops.orderIndex)),
		db
			.select({
				journeyId: segments.journeyId,
				travelDurationMinutes: segments.travelDurationMinutes
			})
			.from(segments)
			.where(inArray(segments.journeyId, ids))
	]);

	const stopsByJourney = new Map<number, StopFacts[]>();
	for (const stop of allStops) {
		const bucket = stopsByJourney.get(stop.journeyId);
		if (bucket) bucket.push(stop);
		else stopsByJourney.set(stop.journeyId, [stop]);
	}
	const segmentsByJourney = new Map<number, SegmentFacts[]>();
	for (const segment of allSegments) {
		const bucket = segmentsByJourney.get(segment.journeyId);
		if (bucket) bucket.push(segment);
		else segmentsByJourney.set(segment.journeyId, [segment]);
	}

	return list.map((journey) =>
		withDerivedFacts(
			journey,
			stopsByJourney.get(journey.id) ?? [],
			segmentsByJourney.get(journey.id) ?? []
		)
	);
}

/** Active journeys with the derived facts used by the register and map views. */
export async function listActiveJourneys(userId: string) {
	const [own, completed] = await Promise.all([
		db
			.select()
			.from(journeys)
			.where(and(eq(journeys.ownerId, userId), eq(journeys.isCompleted, false)))
			.orderBy(journeys.createdAt),
		db
			.select({ total: count() })
			.from(journeys)
			.where(and(eq(journeys.ownerId, userId), eq(journeys.isCompleted, true)))
	]);

	return { journeys: await withJourneyFacts(own), completedCount: completed[0]?.total ?? 0 };
}
