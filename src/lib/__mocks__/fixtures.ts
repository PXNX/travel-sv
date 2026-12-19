/**
 * Shared sample data for the /preview harness and component tests.
 *
 * Deterministic on purpose: a fixed anchor date keeps snapshots and assertions
 * stable. Import from '#lib/__mocks__/fixtures' in tests.
 */
import type { Journey, JourneyWithDerived, Segment, Stop } from '#lib/types';

export const NOW = new Date('2026-12-12T08:00:00Z');

export const iso = (date: Date) => date.toISOString();

/** ISO timestamp `dayOffset` days from NOW at the given local-ish UTC time. */
export const at = (dayOffset: number, hour: number, minute = 0) =>
	iso(new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + dayOffset, hour, minute));

export const demoUser = {
	id: 'demo',
	email: 'demo@example.com',
	name: 'Alex Reisender',
	isAdmin: false
};

export const stops: Stop[] = [
	{
		id: 1,
		journeyId: 1,
		name: 'Berlin Hbf',
		lat: 52.5251,
		lon: 13.3694,
		orderIndex: 0,
		stayDurationMinutes: 0,
		notes: 'Start early — coffee at the station.'
	},
	{
		id: 2,
		journeyId: 1,
		name: 'Hamburg Central',
		lat: 53.5528,
		lon: 10.0067,
		orderIndex: 1,
		stayDurationMinutes: 90,
		notes: 'Lunch near the harbour.'
	},
	{
		id: 3,
		journeyId: 1,
		name: 'Lüneburg',
		lat: 53.2489,
		lon: 10.4136,
		orderIndex: 2,
		stayDurationMinutes: 120,
		notes: 'Old town & salt works.'
	},
	{
		id: 4,
		journeyId: 1,
		name: 'Hannover Hbf',
		lat: 52.3766,
		lon: 9.7411,
		orderIndex: 3,
		stayDurationMinutes: 60,
		notes: null
	}
];

export const segments: Segment[] = [
	{
		id: 1,
		journeyId: 1,
		fromStopId: 1,
		toStopId: 2,
		mode: 'transit',
		travelDurationMinutes: 106,
		distanceM: 286000,
		transfers: 0,
		transitSummary: 'ICE 704 · Berlin Hbf → Hamburg Hbf',
		transitLegs: [
			{ type: 'walking', durationMinutes: 6, distanceM: 420 },
			{
				type: 'transport',
				lineName: 'ICE 704',
				product: 'ICE',
				direction: 'Hamburg Hbf',
				departure: at(0, 8, 6),
				arrival: at(0, 9, 52),
				departureStation: 'Berlin Hbf',
				arrivalStation: 'Hamburg Hbf',
				departureStationId: '8011160',
				arrivalStationId: '8002549',
				durationMinutes: 106,
				platform: '7'
			}
		]
	},
	{
		id: 2,
		journeyId: 1,
		fromStopId: 2,
		toStopId: 3,
		mode: 'transit',
		travelDurationMinutes: 42,
		distanceM: 56000,
		transfers: 1,
		transitSummary: 'RE 3 → RB 31 · Hamburg → Lüneburg',
		transitLegs: [
			{
				type: 'transport',
				lineName: 'RE 3',
				product: 'RE',
				direction: 'Lüneburg',
				durationMinutes: 28
			},
			{ type: 'walking', durationMinutes: 7, distanceM: 180 },
			{
				type: 'transport',
				lineName: 'RB 31',
				product: 'RB',
				direction: 'Lüneburg',
				durationMinutes: 14
			}
		]
	},
	{
		id: 3,
		journeyId: 1,
		fromStopId: 3,
		toStopId: 4,
		mode: 'drive',
		travelDurationMinutes: 55,
		distanceM: 76000,
		elevationUpM: 120,
		elevationDownM: 95
	}
];

export const baseJourney: Journey = {
	id: 1,
	ownerId: 'demo',
	title: 'Northern Germany Weekend',
	description: 'A slow three-city trip from Berlin up to the coast and back through the heath.',
	isPublic: true,
	shareToken: '11111111-1111-4111-8111-111111111111',
	startDatetime: at(0, 8, 0),
	minimumTransferMinutes: 8,
	deutschlandticketOnly: false,
	isCompleted: false,
	createdAt: iso(new Date(NOW.getTime() - 6 * 86400000)),
	updatedAt: iso(NOW)
};

export const journeyWithDerived: JourneyWithDerived = {
	...baseJourney,
	firstStopName: 'Berlin Hbf',
	lastStopName: 'Hannover Hbf',
	stopCount: 4,
	totalDurationMinutes: 423,
	stopCoords: stops.map((sstop) => ({ lat: sstop.lat, lon: sstop.lon }))
};

export const journeyList: JourneyWithDerived[] = [
	journeyWithDerived,
	{
		...baseJourney,
		id: 2,
		title: 'Rhine Valley by Rail',
		isPublic: false,
		startDatetime: at(12, 9, 30),
		firstStopName: 'Köln Hbf',
		lastStopName: 'Mainz Hbf',
		stopCount: 6,
		totalDurationMinutes: 512,
		stopCoords: [
			{ lat: 50.943, lon: 6.958 },
			{ lat: 50.075, lon: 7.599 },
			{ lat: 50.114, lon: 7.587 },
			{ lat: 50.005, lon: 8.261 }
		]
	},
	{
		...baseJourney,
		id: 3,
		title: 'Alpinepass / Dolomites',
		isPublic: false,
		startDatetime: null,
		firstStopName: 'München Hbf',
		lastStopName: 'Bolzano',
		stopCount: 3,
		totalDurationMinutes: 0,
		stopCoords: [
			{ lat: 48.14, lon: 11.558 },
			{ lat: 47.05, lon: 11.4 },
			{ lat: 46.5, lon: 11.35 }
		]
	}
];

export const indexData = {
	journeys: journeyList,
	completedCount: 2,
	user: demoUser,
	requestId: 'preview'
};

export const emptyIndexData = {
	journeys: [] as JourneyWithDerived[],
	completedCount: 0,
	user: { ...demoUser, id: 'demo-empty' },
	requestId: 'preview'
};

export const editorData = {
	journey: baseJourney,
	stops,
	segments,
	user: demoUser
};

export const completedData = {
	journeys: [
		{
			...journeyWithDerived,
			id: 9,
			title: 'Paris Spring Break',
			isCompleted: true,
			firstStopName: 'Karlsruhe',
			lastStopName: 'Paris Gare du Nord'
		},
		{
			...journeyWithDerived,
			id: 10,
			title: 'Odense & Copenhagen',
			isCompleted: true,
			firstStopName: 'Hamburg Hbf',
			lastStopName: 'København H'
		}
	]
};

export const sharedData = {
	journey: { ...baseJourney, ownerName: 'Alex Reisender' },
	stops,
	segments
};

export const adminData = {
	windowDays: 7,
	byDay: [
		{ day: '2026-12-17', kind: 'upstream', total: 4 },
		{ day: '2026-12-17', kind: 'request', total: 1 },
		{ day: '2026-12-18', kind: 'error', total: 2 },
		{ day: '2026-12-19', kind: 'request', total: 3 },
		{ day: '2026-12-19', kind: 'upstream', total: 6 }
	],
	upstreams: [
		{ name: 'hafas', calls: 9, failures: 4, avgMs: 2140, maxMs: 14800 },
		{ name: 'osrm-foot', calls: 6, failures: 1, avgMs: 380, maxMs: 3200 },
		{ name: 'transitous', calls: 3, failures: 0, avgMs: 900, maxMs: 1200 }
	],
	requestPaths: [
		{ name: 'POST /journeys/1', calls: 2, avgMs: 18200, maxMs: 24000 },
		{ name: 'GET /journeys/1', calls: 3, avgMs: 4100, maxMs: 5200 }
	],
	recentErrors: [
		{
			id: 2,
			name: 'DrizzleQueryError',
			status: 500,
			path: '/journeys/7',
			requestId: '5a17-9c02-8e4b',
			meta: JSON.stringify({ message: 'Failed query: select "stops" from "journeys"' }),
			createdAt: '2026-12-19T08:42:00.000Z'
		},
		{
			id: 1,
			name: 'AbortError',
			status: 503,
			path: '/journeys/1',
			requestId: 'b7e1-3d90-2f6a',
			meta: JSON.stringify({ message: 'HAFAS upstream timed out' }),
			createdAt: '2026-12-18T21:05:00.000Z'
		}
	],
	totals: { events: 16, errors: 2, slowRequests: 5, upstreamFailures: 9 }
};
