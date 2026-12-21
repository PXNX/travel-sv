import { describe, it, expect } from 'vitest';
import { planSegmentRecompute, type ExistingSegmentFacts } from './segmentPlanning';
import type { Stop } from '#lib/types';

const stop = (id: number, orderIndex = id - 1): Stop => ({
	id,
	journeyId: 1,
	name: `Stop ${id}`,
	lat: 50 + id,
	lon: 8 + id,
	orderIndex,
	stayDurationMinutes: 0,
	notes: null
});

const stored = (
	fromStopId: number,
	toStopId: number,
	overrides: Partial<ExistingSegmentFacts> = {}
): ExistingSegmentFacts => ({
	fromStopId,
	toStopId,
	mode: 'walk',
	travelDurationMinutes: 12,
	...overrides
});

describe('planSegmentRecompute', () => {
	it('returns nothing for fewer than two stops', () => {
		expect(planSegmentRecompute([], [])).toEqual([]);
		expect(planSegmentRecompute([stop(1)], [])).toEqual([]);
	});

	it('plans every adjacent pair as walk when nothing is stored', () => {
		const planned = planSegmentRecompute([stop(1), stop(2), stop(3)], []);
		expect(planned).toHaveLength(2);
		expect(planned.every((pair) => pair.needsCompute && pair.mode === 'walk')).toBe(true);
		expect(planned.map((pair) => [pair.from.id, pair.to.id])).toEqual([
			[1, 2],
			[2, 3]
		]);
	});

	it('keeps a stored pair and its mode when no stop is affected', () => {
		const planned = planSegmentRecompute(
			[stop(1), stop(2)],
			[stored(1, 2, { mode: 'transit', travelDurationMinutes: 40 })],
			[]
		);
		expect(planned[0]).toMatchObject({ needsCompute: false, mode: 'transit' });
	});

	it('recomputes a stored pair without a duration even when unaffected', () => {
		// [999] is explicit: with the list omitted every pair recomputes anyway,
		// which would hide whether the null duration alone triggers it.
		const planned = planSegmentRecompute(
			[stop(1), stop(2)],
			[stored(1, 2, { travelDurationMinutes: null })],
			[999]
		);
		expect(planned[0].needsCompute).toBe(true);
	});

	it('recomputes only pairs touching an affected stop', () => {
		const stops = [stop(1), stop(2), stop(3), stop(4)];
		const existing = [stored(1, 2), stored(2, 3), stored(3, 4)];

		expect(planSegmentRecompute(stops, existing, [2]).map((p) => p.needsCompute)).toEqual([
			true,
			true,
			false
		]);
		expect(planSegmentRecompute(stops, existing, [3]).map((p) => p.needsCompute)).toEqual([
			false,
			true,
			true
		]);
	});

	it('computes only missing pairs with an empty affected list (delete/reorder)', () => {
		const planned = planSegmentRecompute([stop(1), stop(2), stop(3)], [stored(1, 2)], []);
		expect(planned.map((p) => p.needsCompute)).toEqual([false, true]);
	});

	it('recomputes everything when affected ids are omitted', () => {
		const planned = planSegmentRecompute([stop(1), stop(2)], [stored(1, 2)]);
		expect(planned[0].needsCompute).toBe(true);
	});

	it('treats pairs as directed', () => {
		const planned = planSegmentRecompute([stop(1), stop(2)], [stored(2, 1)]);
		expect(planned[0].needsCompute).toBe(true);
	});

	it('lets the last stored row for a pair win', () => {
		const planned = planSegmentRecompute(
			[stop(1), stop(2)],
			[
				stored(1, 2, { mode: 'walk', travelDurationMinutes: null }),
				stored(1, 2, { mode: 'transit', travelDurationMinutes: 30 })
			],
			[]
		);
		expect(planned[0]).toMatchObject({ needsCompute: false, mode: 'transit' });
	});

	it('follows the array order, not orderIndex', () => {
		const planned = planSegmentRecompute([stop(3, 2), stop(1, 0), stop(2, 1)], []);
		expect(planned.map((pair) => [pair.from.id, pair.to.id])).toEqual([
			[3, 1],
			[1, 2]
		]);
	});
});
