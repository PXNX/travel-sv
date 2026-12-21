import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Stop } from '#lib/types';
import { recomputeSegments } from './recomputeSegments';
import { computeSegment } from './computeSegment';
import { inArray } from 'drizzle-orm';

const dbState = vi.hoisted(() => {
	const deleteWhere = vi.fn();
	const selectQueue: unknown[] = [];
	const db = {
		select: vi.fn(() => selectQueue.shift()),
		delete: vi.fn(() => ({ where: deleteWhere }))
	};
	return { db, deleteWhere, selectQueue };
});

vi.mock('./db', () => ({ db: dbState.db }));

vi.mock('./computeSegment', () => ({ computeSegment: vi.fn() }));

vi.mock('./schema', () => ({ journeys: {}, stops: {}, segments: {} }));

vi.mock('drizzle-orm', () => ({
	eq: vi.fn(() => 'eq'),
	asc: vi.fn(() => 'asc'),
	inArray: vi.fn(() => 'inArray')
}));

/** A drizzle select chain stub: awaitable itself and supporting limit/orderBy. */
function chainFor(rows: unknown[]) {
	const chain = {
		from: vi.fn(),
		where: vi.fn(),
		orderBy: vi.fn(() => Promise.resolve(rows)),
		limit: vi.fn(() => Promise.resolve(rows)),
		then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
			Promise.resolve(rows).then(resolve, reject)
	};
	chain.from.mockReturnValue(chain);
	chain.where.mockReturnValue(chain);
	return chain;
}

/** Queue the three reads recomputeSegments issues, in call order. */
function queueSelects(rows: { journeys?: unknown[]; stops?: unknown[]; segments?: unknown[] }) {
	dbState.selectQueue.push(
		chainFor(rows.journeys ?? []),
		chainFor(rows.stops ?? []),
		chainFor(rows.segments ?? [])
	);
}

function stop(id: number, orderIndex = id): Stop {
	return {
		id,
		journeyId: 1,
		name: `Stop ${id}`,
		lat: 50 + id / 100,
		lon: 8,
		orderIndex,
		stayDurationMinutes: 0,
		notes: null
	};
}

function storedSegment(
	id: number,
	fromStopId: number,
	toStopId: number,
	mode = 'walk',
	travelDurationMinutes: number | null = 10
) {
	return { id, fromStopId, toStopId, mode, travelDurationMinutes };
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	dbState.selectQueue.length = 0;
	dbState.db.select.mockClear();
	dbState.db.delete.mockClear();
	dbState.deleteWhere.mockReset().mockResolvedValue(undefined);
	vi.mocked(computeSegment).mockReset();
	vi.mocked(inArray).mockClear();
	consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
	consoleError.mockRestore();
});

describe('recomputeSegments', () => {
	it('deletes existing segments without computing when the journey has fewer than two stops', async () => {
		queueSelects({
			journeys: [{ minimumTransferMinutes: 5, deutschlandticketOnly: true }],
			stops: [stop(1)],
			segments: [storedSegment(10, 1, 2)]
		});

		await recomputeSegments(1);

		expect(dbState.deleteWhere).toHaveBeenCalledTimes(1);
		expect(computeSegment).not.toHaveBeenCalled();
	});

	it('deletes only segments whose stop pair is no longer adjacent after a reorder', async () => {
		queueSelects({
			stops: [stop(1, 0), stop(2, 1), stop(3, 2)],
			segments: [storedSegment(10, 1, 2), storedSegment(11, 2, 3), storedSegment(12, 1, 3)]
		});

		await recomputeSegments(1, { affectedStopIds: [] });

		expect(inArray).toHaveBeenCalledTimes(1);
		expect(vi.mocked(inArray).mock.calls[0][1]).toEqual([12]);
		expect(computeSegment).not.toHaveBeenCalled();
	});

	it('keeps computing other pairs when one segment computation rejects', async () => {
		queueSelects({
			stops: [stop(1, 0), stop(2, 1), stop(3, 2)],
			segments: [storedSegment(10, 1, 2), storedSegment(11, 2, 3)]
		});
		vi.mocked(computeSegment)
			.mockRejectedValueOnce(new Error('routing unavailable'))
			.mockResolvedValueOnce({} as never);

		await recomputeSegments(1, { affectedStopIds: [1, 2, 3] });

		expect(computeSegment).toHaveBeenCalledTimes(2);
		// The failed pair is still adjacent, so its existing row must survive.
		expect(dbState.deleteWhere).not.toHaveBeenCalled();
	});

	it('computes a new adjacency while keeping existing segments when affectedStopIds is empty', async () => {
		queueSelects({
			stops: [stop(1, 0), stop(2, 1), stop(3, 2)],
			segments: [storedSegment(10, 1, 2)]
		});

		await recomputeSegments(1, { affectedStopIds: [] });

		expect(computeSegment).toHaveBeenCalledTimes(1);
		const [from, to] = vi.mocked(computeSegment).mock.calls[0];
		expect(from).toMatchObject({ id: 2 });
		expect(to).toMatchObject({ id: 3 });
		expect(dbState.deleteWhere).not.toHaveBeenCalled();
	});

	it('passes requireConfirmed for transit segments and nothing for walk segments', async () => {
		queueSelects({
			journeys: [{ minimumTransferMinutes: 8, deutschlandticketOnly: false }],
			stops: [stop(1, 0), stop(2, 1), stop(3, 2)],
			segments: [storedSegment(10, 1, 2, 'transit', 20), storedSegment(11, 2, 3, 'walk', 15)]
		});

		await recomputeSegments(1, { affectedStopIds: [1, 2, 3] });

		const calls = vi.mocked(computeSegment).mock.calls;
		const transitCall = calls.find((call) => call[3] === 'transit');
		const walkCall = calls.find((call) => call[3] === 'walk');

		expect(transitCall?.[4]).toBe(8);
		expect(transitCall?.[5]).toBe(false);
		expect(transitCall?.[6]).toEqual({ requireConfirmed: true });
		expect(walkCall?.[4]).toBe(8);
		expect(walkCall?.[5]).toBe(false);
		expect(walkCall?.[6]).toEqual({});
	});

	it('falls back to 5 transfer minutes and Deutschlandticket-only when the journey row is missing', async () => {
		queueSelects({ journeys: [], stops: [stop(1, 0), stop(2, 1)], segments: [] });

		await recomputeSegments(42);

		expect(computeSegment).toHaveBeenCalledWith(
			expect.objectContaining({ id: 1 }),
			expect.objectContaining({ id: 2 }),
			42,
			'walk',
			5,
			true,
			{}
		);
	});

	it('forwards affectedStopIds so only pairs next to an affected stop are computed', async () => {
		queueSelects({
			stops: [stop(1, 0), stop(2, 1), stop(3, 2), stop(4, 3)],
			segments: [storedSegment(10, 1, 2), storedSegment(11, 2, 3), storedSegment(12, 3, 4)]
		});

		await recomputeSegments(1, { affectedStopIds: [3] });

		const pairs = vi
			.mocked(computeSegment)
			.mock.calls.map(([from, to]) => `${(from as Stop).id}-${(to as Stop).id}`)
			.sort();

		expect(pairs).toEqual(['2-3', '3-4']);
	});
});
