/**
 * Deep Öffi/transit variation tests for computeSegment.
 *
 * The real API responses are mocked with a URL-routing fetch stub, so each case
 * exercises the actual parsing, filtering, geometry and persistence code.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Stop } from '#lib/types';

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

const db = vi.hoisted(() => {
	const limit = vi.fn(async () => [] as unknown[]);
	const where = vi.fn(() => ({ limit }));
	const from = vi.fn(() => ({ where }));
	const select = vi.fn(() => ({ from }));
	const values = vi.fn(async (row: Record<string, unknown>) => {
		void row;
	});
	const insert = vi.fn(() => ({ values }));
	const updateWhere = vi.fn(async () => undefined);
	const set = vi.fn(() => ({ where: updateWhere }));
	const update = vi.fn(() => ({ set }));
	return { limit, where, from, select, values, insert, updateWhere, set, update };
});

vi.mock('./db', () => ({
	db: { select: db.select, insert: db.insert, update: db.update }
}));
vi.mock('./schema', () => ({ segments: {} }));
vi.mock('drizzle-orm', () => ({
	eq: vi.fn((column: unknown, value: unknown) => ({ column, value })),
	and: vi.fn((...conditions: unknown[]) => conditions)
}));

import { computeSegment, NoConfirmedTransitError } from './computeSegment';

// ── Fixtures ────────────────────────────────────────────────────────

const stop = (id: number, name: string, lat: number, lon: number): Stop => ({
	id,
	journeyId: 1,
	name,
	lat,
	lon,
	orderIndex: id - 1,
	stayDurationMinutes: 0,
	notes: null
});

const BERLIN = stop(1, 'Berlin Hbf', 52.52, 13.4);
const HAMBURG = stop(2, 'Hamburg Hbf', 53.55, 10.0);
const PARIS = stop(3, 'Paris Gare du Nord', 48.85, 2.35);

const response = (data: unknown, status = 200) => ({
	ok: status >= 200 && status < 300,
	status,
	json: async () => data,
	text: async () => JSON.stringify(data)
});

const httpError = (status = 500, body = 'upstream down') => ({
	ok: false,
	status,
	json: async () => {
		throw new Error('no json body');
	},
	text: async () => body
});

const badJson = () => ({
	ok: true,
	status: 200,
	json: async () => {
		throw new SyntaxError('Unexpected token < in JSON');
	},
	text: async () => '<html>not json</html>'
});

/** A timed HAFAS vehicle leg. Origin/destination have no coordinates by default. */
const timed = (overrides: Record<string, unknown> = {}) => ({
	line: { productName: 'S', name: '8' },
	direction: 'Wiesbaden Hbf',
	departure: '2024-01-01T09:00:00+01:00',
	arrival: '2024-01-01T09:25:00+01:00',
	origin: { id: '8001', name: 'Frankfurt Hbf' },
	destination: { id: '8002', name: 'Mainz Hbf' },
	...overrides
});

const walk = (overrides: Record<string, unknown> = {}) => ({
	walking: true,
	departure: '2024-01-01T08:50:00+01:00',
	arrival: '2024-01-01T08:58:00+01:00',
	origin: { name: 'Start' },
	destination: { name: 'Station' },
	...overrides
});

const hafas = (journeys: unknown[]) => response({ journeys });
const transitous = (itineraries: unknown[]) => response({ itineraries });

const transitousLeg = (overrides: Record<string, unknown> = {}) => ({
	mode: 'BUS',
	duration: 900,
	startTime: '2026-08-22T10:03:00Z',
	endTime: '2026-08-22T10:18:00Z',
	routeShortName: '55',
	headsign: 'Zentrum',
	from: { name: 'Station', lat: 50.001, lon: 8.001, id: 'de:1' },
	to: { name: 'Ziel', lat: 50.01, lon: 8.01, id: 'de:2' },
	...overrides
});

const transitousWalk = (overrides: Record<string, unknown> = {}) => ({
	mode: 'WALK',
	duration: 180,
	startTime: '2026-08-22T10:00:00Z',
	endTime: '2026-08-22T10:03:00Z',
	from: { name: 'Start', lat: 50, lon: 8 },
	to: { name: 'Station', lat: 50.001, lon: 8.001 },
	...overrides
});

const transitousItinerary = (legs: unknown[], overrides: Record<string, unknown> = {}) => ({
	duration: 1200,
	transfers: 0,
	endTime: '2026-08-22T10:20:00Z',
	legs,
	...overrides
});

interface FetchRoutes {
	hafas?: () => unknown;
	transitous?: () => unknown;
	trip?: (url: string) => unknown;
	osrm?: (url: string) => unknown;
	elevation?: () => unknown;
}

let routes: FetchRoutes;

beforeEach(() => {
	vi.clearAllMocks();
	db.limit.mockResolvedValue([]);
	routes = {};
	mockFetch.mockImplementation((input: string | URL | Request) => {
		const url = String(input);
		if (url.includes('v6.db.transport.rest/journeys')) {
			return Promise.resolve(routes.hafas ? routes.hafas() : httpError());
		}
		if (url.includes('v6.db.transport.rest/trips/')) {
			return Promise.resolve(routes.trip ? routes.trip(url) : response({}));
		}
		if (url.includes('api.transitous.org')) {
			return Promise.resolve(routes.transitous ? routes.transitous() : httpError());
		}
		if (url.includes('routing.openstreetmap.de') || url.includes('router.project-osrm.org')) {
			return Promise.resolve(
				routes.osrm
					? routes.osrm(url)
					: response({
							code: 'Ok',
							routes: [
								{
									distance: 1200,
									duration: 600,
									geometry: {
										coordinates: [
											[8, 50],
											[8.005, 50.005],
											[8.01, 50.01]
										]
									}
								}
							]
						})
			);
		}
		if (url.includes('api.open-elevation.com')) {
			return Promise.resolve(
				routes.elevation
					? routes.elevation()
					: response({ results: [{ elevation: 100 }, { elevation: 140 }] })
			);
		}
		return Promise.reject(new Error(`Unexpected fetch: ${url}`));
	});
});

const urlsCalled = () => mockFetch.mock.calls.map((call) => String(call[0]));

// ── HAFAS parsing ───────────────────────────────────────────────────

describe('HAFAS: confirmed Öffi connections', () => {
	it('parses a direct connection', async () => {
		routes.hafas = () => hafas([{ legs: [timed()] }]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitSummary).toBe('S 8');
		expect(r.transfers).toBe(0);
		expect(r.transitLegs).toHaveLength(1);
		expect(r.travelDurationMinutes).toBe(25);
	});

	it('counts one transfer between two vehicle legs', async () => {
		routes.hafas = () =>
			hafas([
				{
					legs: [
						timed({ arrival: '2024-01-01T09:10:00+01:00' }),
						timed({
							line: { productName: 'RE', name: '3' },
							departure: '2024-01-01T09:15:00+01:00',
							arrival: '2024-01-01T09:40:00+01:00'
						})
					]
				}
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transfers).toBe(1);
		expect(r.transitSummary).toBe('S 8 → RE 3');
		expect(r.travelDurationMinutes).toBe(40);
	});

	it('counts two transfers across three vehicle legs', async () => {
		routes.hafas = () =>
			hafas([
				{
					legs: [
						timed({ arrival: '2024-01-01T09:05:00+01:00' }),
						timed({
							line: { productName: 'U', name: '2' },
							departure: '2024-01-01T09:10:00+01:00',
							arrival: '2024-01-01T09:20:00+01:00'
						}),
						timed({
							line: { productName: 'Bus', name: '200' },
							departure: '2024-01-01T09:25:00+01:00',
							arrival: '2024-01-01T09:45:00+01:00'
						})
					]
				}
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transfers).toBe(2);
		expect(r.transitSummary).toBe('S 8 → U 2 → Bus 200');
	});

	it('picks the journey with the earliest arrival, not the first in the array', async () => {
		routes.hafas = () =>
			hafas([
				{
					legs: [
						timed({
							departure: '2024-01-01T09:30:00+01:00',
							arrival: '2024-01-01T10:00:00+01:00'
						})
					]
				},
				{
					legs: [
						timed({
							departure: '2024-01-01T09:05:00+01:00',
							arrival: '2024-01-01T09:30:00+01:00'
						})
					]
				}
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitLegs?.[0].departure).toBe('2024-01-01T09:05:00+01:00');
		expect(r.travelDurationMinutes).toBe(25);
	});

	it('takes the walk-to-station time from a leading HAFAS walking leg', async () => {
		routes.hafas = () => hafas([{ legs: [walk(), timed()] }]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.walkToStationMin).toBe(8);
		expect(r.walkFromStationMin).toBe(0);
		expect(r.travelDurationMinutes).toBe(35); // 08:50 → 09:25, walk included
	});

	it('takes the walk-from-station time from a trailing HAFAS walking leg', async () => {
		routes.hafas = () =>
			hafas([
				{
					legs: [
						timed(),
						walk({ departure: '2024-01-01T09:25:00+01:00', arrival: '2024-01-01T09:30:00+01:00' })
					]
				}
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.walkFromStationMin).toBe(5);
		expect(r.travelDurationMinutes).toBe(30);
	});

	it('uses OSRM walk time to the station when HAFAS sends no walking legs', async () => {
		routes.hafas = () =>
			hafas([
				{
					legs: [
						timed({
							origin: {
								id: '8001',
								name: 'Frankfurt Hbf',
								location: { latitude: 50.1, longitude: 8.6 }
							},
							destination: {
								id: '8002',
								name: 'Mainz Hbf',
								location: { latitude: 50.0, longitude: 8.2 }
							}
						})
					]
				}
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		// OSRM mock: 600 s = 10 min at each end
		expect(r.walkToStationMin).toBe(10);
		expect(r.walkFromStationMin).toBe(10);
		expect(r.travelDurationMinutes).toBe(45);
	});

	it('falls back to haversine walk time when OSRM fails', async () => {
		routes.hafas = () =>
			hafas([
				{
					legs: [
						timed({
							origin: { location: { latitude: 50.1, longitude: 8.6 } },
							destination: { location: { latitude: 50.0, longitude: 8.2 } }
						})
					]
				}
			]);
		routes.osrm = () => {
			throw new Error('OSRM off');
		};
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.walkToStationMin).toBeGreaterThan(0);
		expect(r.walkFromStationMin).toBeGreaterThan(0);
	});

	it('keeps the actual platform and falls back to the planned one', async () => {
		routes.hafas = () =>
			hafas([
				{
					legs: [
						timed({ departurePlatform: '7' }),
						timed({
							line: { productName: 'RE', name: '3' },
							departure: '2024-01-01T09:30:00+01:00',
							arrival: '2024-01-01T09:50:00+01:00',
							plannedDeparturePlatform: '12'
						})
					]
				}
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitLegs?.[0].platform).toBe('7');
		expect(r.transitLegs?.[1].platform).toBe('12');
	});

	it.each([
		['S', '8', 'S 8'],
		['RE', 'RB 93', 'RB 93'],
		['Bus', 'Bus 200', 'Bus 200'],
		['ICE', 'ICE 704', 'ICE 704'],
		['U', 'U2', 'U2'],
		['S', 'S 8', 'S 8'],
		['STR', '12', 'STR 12']
	])('names the line %s + %s as %s', async (productName, name, expected) => {
		routes.hafas = () => hafas([{ legs: [timed({ line: { productName, name } })] }]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitSummary).toBe(expected);
	});

	it('uses ÖPNV when a confirmed trip has no line name', async () => {
		routes.hafas = () =>
			hafas([
				{
					legs: [
						timed({
							line: undefined,
							tripId: '1|confirmed',
							product: undefined
						})
					]
				}
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitSummary).toBe('ÖPNV');
		expect(r.transitLegs?.[0].lineName).toBe('ÖPNV');
	});

	it('accepts a timed leg with a tripId even without a line object', async () => {
		routes.hafas = () =>
			hafas([{ legs: [timed({ line: undefined, tripId: '1|confirmed-trip' })] }]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitLegs).toHaveLength(1);
		expect(r.transitLegs?.[0].type).toBe('transport');
	});

	it('rejects a walking-only journey', async () => {
		routes.hafas = () => hafas([{ legs: [walk()] }]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitLegs).toBeNull();
		expect(r.transitSummary).toBeNull();
	});

	it('rejects an explicit OTHER product', async () => {
		routes.hafas = () => hafas([{ legs: [timed({ product: 'OTHER', line: undefined })] }]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitLegs).toBeNull();
	});

	it('rejects a vehicle leg without times', async () => {
		routes.hafas = () => hafas([{ legs: [timed({ departure: undefined, arrival: undefined })] }]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitLegs).toBeNull();
	});

	it('falls back to Transitous when HAFAS returns an HTTP error', async () => {
		routes.hafas = () => httpError(503);
		routes.transitous = () => transitous([transitousItinerary([transitousLeg()])]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitSummary).toBe('55');
		expect(urlsCalled().some((url) => url.includes('api.transitous.org'))).toBe(true);
	});

	it('falls back to Transitous when HAFAS returns zero journeys', async () => {
		routes.hafas = () => hafas([]);
		routes.transitous = () => transitous([transitousItinerary([transitousLeg()])]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitSummary).toBe('55');
	});

	it('falls back to Transitous when HAFAS returns invalid JSON', async () => {
		routes.hafas = () => badJson();
		routes.transitous = () => transitous([transitousItinerary([transitousLeg()])]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitSummary).toBe('55');
	});

	it('skips HAFAS entirely when a stop is outside Germany', async () => {
		routes.transitous = () => transitous([transitousItinerary([transitousLeg()])]);
		const r = await computeSegment(PARIS, PARIS, 1, 'transit');
		expect(r.transitSummary).toBe('55');
		expect(urlsCalled().some((url) => url.includes('v6.db.transport.rest'))).toBe(false);
	});
});

// ── HAFAS request parameters ───────────────────────────────────────

describe('HAFAS: request parameters', () => {
	it('asks for Deutschlandticket connections only when enabled', async () => {
		routes.hafas = () => hafas([{ legs: [timed()] }]);
		await computeSegment(BERLIN, HAMBURG, 1, 'transit', 5, true);
		const url = urlsCalled().find((u) => u.includes('v6.db.transport.rest/journeys'))!;
		expect(url).toContain('nationalExpress=false');
		expect(url).toContain('national=false');
		expect(url).toContain('deutschlandTicketConnectionsOnly=true');
	});

	it('allows long-distance trains when the ticket filter is off', async () => {
		routes.hafas = () => hafas([{ legs: [timed()] }]);
		await computeSegment(BERLIN, HAMBURG, 1, 'transit', 5, false);
		const url = urlsCalled().find((u) => u.includes('v6.db.transport.rest/journeys'))!;
		expect(url).toContain('nationalExpress=true');
		expect(url).toContain('national=true');
		expect(url).toContain('deutschlandTicketConnectionsOnly=false');
	});

	it.each([
		[-5, '0'],
		[0, '0'],
		[7.4, '7'],
		[8, '8'],
		[30, '30'],
		[99, '30']
	])('clamps transfer time %s to %s', async (input, expected) => {
		routes.hafas = () => hafas([{ legs: [timed()] }]);
		await computeSegment(BERLIN, HAMBURG, 1, 'transit', input);
		const url = urlsCalled().find((u) => u.includes('v6.db.transport.rest/journeys'))!;
		expect(url).toContain(`transferTime=${expected}`);
	});

	it('requests polylines, stopovers and English labels', async () => {
		routes.hafas = () => hafas([{ legs: [timed()] }]);
		await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		const url = urlsCalled().find((u) => u.includes('v6.db.transport.rest/journeys'))!;
		expect(url).toContain('polylines=true');
		expect(url).toContain('stopovers=true');
		expect(url).toContain('language=en');
		expect(url).toContain('startWithWalking=true');
	});

	it('searches four hours earlier for a previous connection', async () => {
		const referenceTime = new Date('2024-01-01T10:00:00Z');
		routes.hafas = () =>
			hafas([
				{
					legs: [
						timed({
							departure: '2024-01-01T08:00:00Z',
							arrival: '2024-01-01T08:30:00Z'
						})
					]
				},
				{
					legs: [
						timed({
							departure: '2024-01-01T09:00:00Z',
							arrival: '2024-01-01T09:30:00Z'
						})
					]
				}
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit', 5, true, {
			referenceTime,
			earlierThan: true
		});
		const url = urlsCalled().find((u) => u.includes('v6.db.transport.rest/journeys'))!;
		expect(url).toContain(`departure=${encodeURIComponent('2024-01-01T06:00:00.000Z')}`);
		expect(r.transitLegs?.[0].departure).toBe('2024-01-01T09:00:00Z');
	});

	it('searches one minute later for the next connection', async () => {
		const referenceTime = new Date('2024-01-01T10:00:00Z');
		routes.hafas = () =>
			hafas([
				{
					legs: [
						timed({
							departure: '2024-01-01T08:00:00Z',
							arrival: '2024-01-01T08:30:00Z'
						})
					]
				},
				{
					legs: [
						timed({
							departure: '2024-01-01T11:00:00Z',
							arrival: '2024-01-01T11:30:00Z'
						})
					]
				}
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit', 5, true, {
			referenceTime,
			earlierThan: false
		});
		const url = urlsCalled().find((u) => u.includes('v6.db.transport.rest/journeys'))!;
		expect(url).toContain(`departure=${encodeURIComponent('2024-01-01T10:01:00.000Z')}`);
		expect(r.transitLegs?.[0].departure).toBe('2024-01-01T11:00:00Z');
	});

	it('does not use Transitous for a time-bound alternative search', async () => {
		routes.hafas = () => httpError(500);
		routes.transitous = () => transitous([transitousItinerary([transitousLeg()])]);
		await expect(
			computeSegment(BERLIN, HAMBURG, 1, 'transit', 5, true, {
				referenceTime: new Date(),
				earlierThan: true,
				requireConfirmed: true
			})
		).rejects.toBeInstanceOf(NoConfirmedTransitError);
		expect(urlsCalled().some((url) => url.includes('api.transitous.org'))).toBe(false);
	});
});

// ── HAFAS geometry ─────────────────────────────────────────────────

describe('HAFAS: geometry', () => {
	const featureCollection = (coords: [number, number][]) => ({
		type: 'FeatureCollection',
		features: [
			{
				type: 'Feature',
				geometry: { type: 'LineString', coordinates: coords }
			}
		]
	});

	it('reads a GeoJSON FeatureCollection polyline', async () => {
		routes.hafas = () =>
			hafas([
				{
					legs: [
						timed({
							polyline: featureCollection([
								[8.6, 50.1],
								[8.4, 50.05],
								[8.2, 50.0]
							])
						})
					]
				}
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitGeometry?.[0].coords).toEqual([
			[50.1, 8.6],
			[50.05, 8.4],
			[50.0, 8.2]
		]);
	});

	it('decodes a GeometryCollection polyline', async () => {
		routes.hafas = () =>
			hafas([
				{
					legs: [
						timed({
							polyline: {
								type: 'GeometryCollection',
								geometries: [
									{
										type: 'LineString',
										coordinates: [
											[8.6, 50.1],
											[8.5, 50.05]
										]
									},
									{ type: 'Point', coordinates: [8.4, 50.0] }
								]
							}
						})
					]
				}
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitGeometry?.[0].coords).toEqual([
			[50.1, 8.6],
			[50.05, 8.5]
		]);
	});

	it('decodes an encoded polyline string', async () => {
		// Google's reference example, precision 5.
		const encoded = '_p~iF~ps|U_ulLnnqC_mqNvxq`@';
		routes.hafas = () => hafas([{ legs: [timed({ polyline: encoded })] }]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitGeometry?.[0].coords).toEqual([
			[38.5, -120.2],
			[40.7, -120.95],
			[43.252, -126.453]
		]);
	});

	it('falls back to stopovers when there is no polyline', async () => {
		routes.hafas = () =>
			hafas([
				{
					legs: [
						timed({
							stopovers: [
								{ stop: { location: { latitude: 50.1, longitude: 8.6 } } },
								{ stop: { location: { latitude: 50.0, longitude: 8.2 } } }
							]
						})
					]
				}
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitGeometry?.[0].coords).toEqual([
			[50.1, 8.6],
			[50.0, 8.2]
		]);
	});

	it('fetches trip geometry by tripId when the leg has none', async () => {
		routes.hafas = () => hafas([{ legs: [timed({ tripId: '1|trip' })] }]);
		routes.trip = () =>
			response({
				polyline: featureCollection([
					[8.6, 50.1],
					[8.2, 50.0]
				])
			});
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(urlsCalled().some((url) => url.includes('/trips/1%7Ctrip'))).toBe(true);
		expect(r.transitGeometry?.[0].coords).toEqual([
			[50.1, 8.6],
			[50.0, 8.2]
		]);
	});

	it('never draws a straight line for a vehicle leg without geometry', async () => {
		routes.hafas = () =>
			hafas([
				{
					legs: [
						timed({
							origin: { location: { latitude: 50.1, longitude: 8.6 } },
							destination: { location: { latitude: 50.0, longitude: 8.2 } }
						})
					]
				}
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitGeometry).toEqual([]);
	});

	it('fetches a real footpath for walking legs without geometry', async () => {
		routes.hafas = () =>
			hafas([
				{
					legs: [
						walk({
							origin: { name: 'Start', location: { latitude: 52.52, longitude: 13.4 } },
							destination: { name: 'Hbf', location: { latitude: 52.53, longitude: 13.41 } }
						}),
						timed()
					]
				}
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		const walking = r.transitGeometry?.find((g) => g.mode === 'walking');
		expect(walking?.coords).toEqual([
			[50, 8],
			[50.005, 8.005],
			[50.01, 8.01]
		]);
	});

	it('does not call OSRM for a walking leg that already has a polyline', async () => {
		routes.hafas = () =>
			hafas([
				{
					legs: [
						walk({
							polyline: featureCollection([
								[13.4, 52.52],
								[13.41, 52.53]
							])
						}),
						timed()
					]
				}
			]);
		await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(urlsCalled().some((url) => url.includes('routing.openstreetmap.de'))).toBe(false);
	});
});

// ── Transitous fallback ────────────────────────────────────────────

describe('Transitous: fallback parsing', () => {
	beforeEach(() => {
		routes.hafas = () => httpError(500);
	});

	it('parses a basic bus itinerary with walk times', async () => {
		routes.transitous = () =>
			transitous([
				transitousItinerary([transitousWalk(), transitousLeg(), transitousWalk({ duration: 120 })])
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitSummary).toBe('55');
		expect(r.travelDurationMinutes).toBe(20);
		expect(r.walkToStationMin).toBe(3);
		expect(r.walkFromStationMin).toBe(2);
		expect(r.transitLegs).toHaveLength(3);
	});

	it('picks the itinerary with the earliest end time', async () => {
		routes.transitous = () =>
			transitous([
				transitousItinerary([transitousLeg({ routeShortName: 'Late' })], {
					endTime: '2026-08-22T12:00:00Z'
				}),
				transitousItinerary([transitousLeg({ routeShortName: 'Early' })], {
					endTime: '2026-08-22T10:00:00Z'
				})
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitSummary).toBe('Early');
	});

	it('skips itineraries without a vehicle leg', async () => {
		routes.transitous = () =>
			transitous([
				transitousItinerary([transitousWalk()], { endTime: '2026-08-22T09:00:00Z' }),
				transitousItinerary([transitousLeg({ routeShortName: 'Real' })])
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitSummary).toBe('Real');
	});

	it('excludes LONG_DISTANCE legs with the Deutschlandticket filter', async () => {
		routes.transitous = () =>
			transitous([
				transitousItinerary([transitousLeg({ mode: 'LONG_DISTANCE', routeShortName: 'ICE 704' })])
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit', 5, true);
		expect(r.transitLegs).toBeNull();
	});

	it.each(['ICE 704', 'IC 2045', 'EC 8', 'FLX 1234'])(
		'excludes %s with the Deutschlandticket filter',
		async (line) => {
			routes.transitous = () =>
				transitous([transitousItinerary([transitousLeg({ routeShortName: line })])]);
			const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit', 5, true);
			expect(r.transitLegs).toBeNull();
		}
	);

	it('keeps ICE when the ticket filter is off', async () => {
		routes.transitous = () =>
			transitous([transitousItinerary([transitousLeg({ routeShortName: 'ICE 704' })])]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit', 5, false);
		expect(r.transitSummary).toBe('ICE 704');
	});

	it('returns nothing when every itinerary is filtered out', async () => {
		routes.transitous = () => transitous([transitousItinerary([transitousWalk()])]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitLegs).toBeNull();
		expect(r.transitSummary).toBeNull();
	});

	it('uses the transfers reported by Transitous', async () => {
		routes.transitous = () =>
			transitous([transitousItinerary([transitousLeg()], { transfers: 3 })]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transfers).toBe(3);
	});

	it('derives transfers from vehicle legs when missing', async () => {
		routes.transitous = () =>
			transitous([
				transitousItinerary(
					[transitousLeg(), transitousLeg({ mode: 'TRAM', routeShortName: 'M1' })],
					{ transfers: undefined }
				)
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transfers).toBe(1);
	});

	it.each([
		['routeShortName', { routeShortName: 'S 1' }, 'S 1'],
		['displayName', { routeShortName: undefined, displayName: 'RE 7' }, 'RE 7'],
		[
			'routeLongName',
			{ routeShortName: undefined, displayName: undefined, routeLongName: 'Regionalbahn' },
			'Regionalbahn'
		],
		['mode', { routeShortName: undefined, displayName: undefined, routeLongName: undefined }, 'BUS']
	])('falls back to %s for the line label', async (_field, overrides, expected) => {
		routes.transitous = () => transitous([transitousItinerary([transitousLeg(overrides)])]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitSummary).toBe(expected);
	});

	it('keeps station ids, names and headsign', async () => {
		routes.transitous = () =>
			transitous([
				transitousItinerary([
					transitousLeg({
						headsign: 'Hauptbahnhof',
						from: { name: 'A', lat: 50, lon: 8, id: 42 },
						to: { name: 'B', lat: 50.1, lon: 8.1, id: 43 }
					})
				])
			]);
		const leg = (await computeSegment(BERLIN, HAMBURG, 1, 'transit')).transitLegs?.[0];
		expect(leg?.direction).toBe('Hauptbahnhof');
		expect(leg?.departureStationId).toBe('42');
		expect(leg?.arrivalStationId).toBe('43');
		expect(leg?.departureStation).toBe('A');
		expect(leg?.arrivalStation).toBe('B');
	});

	it('ignores non-vehicle, non-walk legs but keeps walking legs', async () => {
		routes.transitous = () =>
			transitous([
				transitousItinerary([
					transitousWalk(),
					transitousLeg({ mode: 'BIKE', routeShortName: 'Bike' }),
					transitousLeg()
				])
			]);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitLegs?.map((leg) => leg.type)).toEqual(['walking', 'transport']);
		expect(r.transitSummary).toBe('55');
	});

	it('sends the expected Transitous parameters', async () => {
		routes.transitous = () => transitous([transitousItinerary([transitousLeg()])]);
		await computeSegment(BERLIN, HAMBURG, 1, 'transit', 12);
		const url = urlsCalled().find((u) => u.includes('api.transitous.org'))!;
		expect(url).toContain('fromPlace=52.52%2C13.4');
		expect(url).toContain('toPlace=53.55%2C10');
		expect(url).toContain('minTransferTime=12');
		expect(url).toContain('preTransitModes=WALK');
		expect(url).toContain('postTransitModes=WALK');
		expect(url).toContain('detailedLegs=true');
	});

	it('returns nothing when Transitous is down', async () => {
		routes.transitous = () => httpError(502);
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitLegs).toBeNull();
	});

	it('returns nothing when Transitous sends invalid JSON', async () => {
		routes.transitous = () => badJson();
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		expect(r.transitLegs).toBeNull();
	});

	it('throws NoConfirmedTransitError in requireConfirmed mode when everything fails', async () => {
		routes.transitous = () => httpError(502);
		await expect(
			computeSegment(BERLIN, HAMBURG, 1, 'transit', 5, true, { requireConfirmed: true })
		).rejects.toBeInstanceOf(NoConfirmedTransitError);
	});
});

// ── Persistence ───────────────────────────────────────────────────

describe('computeSegment: persistence', () => {
	it('inserts a new segment row', async () => {
		routes.hafas = () => hafas([{ legs: [timed()] }]);
		await computeSegment(BERLIN, HAMBURG, 7, 'transit');
		expect(db.insert).toHaveBeenCalledOnce();
		const row = db.values.mock.calls[0][0];
		expect(row.journeyId).toBe(7);
		expect(row.fromStopId).toBe(BERLIN.id);
		expect(row.toStopId).toBe(HAMBURG.id);
		expect(row.mode).toBe('transit');
		expect(typeof row.transitLegs).toBe('string');
	});

	it('updates an existing segment row', async () => {
		db.limit.mockResolvedValueOnce([{ id: 77 }]);
		routes.hafas = () => hafas([{ legs: [timed()] }]);
		await computeSegment(BERLIN, HAMBURG, 7, 'transit');
		expect(db.update).toHaveBeenCalledOnce();
		expect(db.set).toHaveBeenCalledOnce();
		expect(db.updateWhere).toHaveBeenCalledOnce();
		expect(db.insert).not.toHaveBeenCalled();
	});

	it('stores null for transit fields that are not available', async () => {
		routes.hafas = () => hafas([{ legs: [walk()] }]);
		await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		const row = db.values.mock.calls[0][0];
		expect(row.transitLegs).toBeNull();
		expect(row.transitSummary).toBeNull();
		expect(row.transfers).toBeNull();
		expect(row.transitGeometry).toBeNull();
	});

	it('stores leg and geometry JSON', async () => {
		routes.hafas = () =>
			hafas([
				{
					legs: [
						timed({
							polyline: {
								type: 'LineString',
								coordinates: [
									[8.6, 50.1],
									[8.2, 50.0]
								]
							}
						})
					]
				}
			]);
		await computeSegment(BERLIN, HAMBURG, 1, 'transit');
		const row = db.values.mock.calls[0][0];
		expect(JSON.parse(String(row.transitLegs))).toHaveLength(1);
		expect(JSON.parse(String(row.transitGeometry))[0].coords).toHaveLength(2);
	});
});

// ── Walk / drive variations ──────────────────────────────────────

describe('walk and drive variations', () => {
	it('falls back to haversine distance when OSRM is down', async () => {
		routes.osrm = () => {
			throw new Error('OSRM down');
		};
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'walk');
		expect(r.distanceM).toBeGreaterThan(200_000);
		expect(r.travelDurationMinutes).toBeCloseTo(r.distanceM / 83.33, 0);
		expect(r.walkGeometry).toHaveLength(2);
	});

	it('computes elevation gain and loss', async () => {
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'walk');
		expect(r.elevationUpM).toBe(40);
		expect(r.elevationDownM).toBe(0);
	});

	it('reports zero elevation when the elevation API fails', async () => {
		routes.elevation = () => {
			throw new Error('elevation down');
		};
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'walk');
		expect(r.elevationUpM).toBe(0);
		expect(r.elevationDownM).toBe(0);
	});

	it('derives elevation loss for a descending route', async () => {
		routes.elevation = () => response({ results: [{ elevation: 300 }, { elevation: 220 }] });
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'walk');
		expect(r.elevationUpM).toBe(0);
		expect(r.elevationDownM).toBe(80);
	});

	it('uses the OSRM drive route with geometry', async () => {
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'drive');
		expect(r.distanceM).toBe(1200);
		expect(r.travelDurationMinutes).toBe(10);
		expect(r.driveGeometry).toEqual([
			[50, 8],
			[50.005, 8.005],
			[50.01, 8.01]
		]);
	});

	it('falls back to haversine distance for drive when OSRM is down', async () => {
		routes.osrm = () => {
			throw new Error('OSRM down');
		};
		const r = await computeSegment(BERLIN, HAMBURG, 1, 'drive');
		expect(r.distanceM).toBeGreaterThan(200_000);
		expect(r.travelDurationMinutes).toBeCloseTo(r.distanceM / 500, 0);
		expect(r.driveGeometry).toHaveLength(2);
	});
});
