import type { Stop, SegmentMode } from '#lib/types';

/** The routing-relevant fields of an already stored segment. */
export interface ExistingSegmentFacts {
	fromStopId: number;
	toStopId: number;
	mode: string;
	travelDurationMinutes: number | null;
}

export interface PlannedSegment {
	from: Stop;
	to: Stop;
	mode: SegmentMode;
	needsCompute: boolean;
}

/**
 * Decide which adjacent stop pairs need a fresh segment computation.
 *
 * A segment depends only on its two endpoint stops (and the journey's routing
 * settings), not on the stops between them, so a pair keeps its existing
 * segment when neither endpoint changed. `affectedStopIds` marks stops whose
 * coordinates changed; omit it to force a full recompute. Pairs without a
 * usable stored segment are always recomputed.
 */
export function planSegmentRecompute(
	orderedStops: Stop[],
	existingSegments: ExistingSegmentFacts[],
	affectedStopIds?: Iterable<number>
): PlannedSegment[] {
	const affected = affectedStopIds === undefined ? null : new Set(affectedStopIds);
	const existingByPair = new Map<string, ExistingSegmentFacts>();
	for (const segment of existingSegments) {
		existingByPair.set(`${segment.fromStopId}-${segment.toStopId}`, segment);
	}

	const planned: PlannedSegment[] = [];
	for (let i = 0; i < orderedStops.length - 1; i++) {
		const from = orderedStops[i] as Stop;
		const to = orderedStops[i + 1] as Stop;
		const existing = existingByPair.get(`${from.id}-${to.id}`);
		const needsCompute =
			!existing ||
			existing.travelDurationMinutes == null ||
			affected === null ||
			affected.has(from.id) ||
			affected.has(to.id);

		planned.push({
			from,
			to,
			mode: (existing?.mode as SegmentMode) ?? 'walk',
			needsCompute
		});
	}
	return planned;
}
