import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	cacheJourney,
	cacheJourneyList,
	cacheNominatimResults,
	clearLocalJourneyDraft,
	getCachedJourney,
	getCachedJourneyList,
	getCachedNominatimResults,
	getLocalJourneyDraft,
	saveLocalJourneyDraft
} from './local';
import type { LocalJourneySnapshot } from './local';
import { baseJourney, segments, stops } from '#lib/__mocks__/fixtures';

let counter = 0;
const unique = (prefix: string) => `${prefix}-${Date.now()}-${counter++}`;

const snapshot: LocalJourneySnapshot = {
	journey: baseJourney,
	stops,
	segments
};

afterEach(() => {
	vi.useRealTimers();
});

describe('journey list cache', () => {
	it('round-trips a list per user', async () => {
		const userId = unique('user');
		const data = [{ id: 1, title: 'Trip' }];
		await cacheJourneyList(userId, data);
		expect(await getCachedJourneyList(userId)).toEqual(data);
	});

	it('returns null for an unknown user', async () => {
		expect(await getCachedJourneyList(unique('nobody'))).toBeNull();
	});
});

describe('journey cache', () => {
	it('round-trips a journey by id', async () => {
		const id = Date.now() + counter++;
		const data = { journey: baseJourney, stops };
		await cacheJourney(id, data);
		expect(await getCachedJourney(id)).toEqual(data);
	});

	it('returns null for an unknown id', async () => {
		expect(await getCachedJourney(-1)).toBeNull();
	});

	it('stores a JSON copy, not the live object', async () => {
		const id = Date.now() + counter++;
		const data = { title: 'original' };
		await cacheJourney(id, data);
		data.title = 'mutated';
		expect(await getCachedJourney(id)).toEqual({ title: 'original' });
	});

	it('turns undefined data into null', async () => {
		const id = Date.now() + counter++;
		await cacheJourney(id, undefined);
		expect(await getCachedJourney(id)).toBeNull();
	});
});

describe('local journey drafts', () => {
	it('saves, reads and clears a draft', async () => {
		const id = Date.now() + counter++;
		await saveLocalJourneyDraft(id, snapshot, '2026-12-12T08:00:00.000Z');
		const draft = await getLocalJourneyDraft(id);
		expect(draft?.baseUpdatedAt).toBe('2026-12-12T08:00:00.000Z');
		expect(draft?.snapshot.journey.title).toBe(baseJourney.title);
		expect(draft?.snapshot.stops).toHaveLength(stops.length);

		await clearLocalJourneyDraft(id);
		expect(await getLocalJourneyDraft(id)).toBeNull();
	});

	it('returns null for a missing draft', async () => {
		expect(await getLocalJourneyDraft(-42)).toBeNull();
	});
});

describe('nominatim cache', () => {
	it('looks up queries case-insensitively', async () => {
		const query = unique('Berlin');
		await cacheNominatimResults(query.toUpperCase(), { places: 2 });
		expect(await getCachedNominatimResults(query.toLowerCase())).toEqual({ places: 2 });
	});

	it('expires entries after five minutes', async () => {
		// Only fake Date: fake-indexeddb needs real timers to finish transactions.
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date('2026-12-12T10:00:00Z'));
		const query = unique('Hamburg');
		await cacheNominatimResults(query, { places: 1 });
		expect(await getCachedNominatimResults(query)).toEqual({ places: 1 });

		vi.setSystemTime(new Date('2026-12-12T10:04:59Z'));
		expect(await getCachedNominatimResults(query)).toEqual({ places: 1 });

		vi.setSystemTime(new Date('2026-12-12T10:05:01Z'));
		expect(await getCachedNominatimResults(query)).toBeNull();
	});
});
