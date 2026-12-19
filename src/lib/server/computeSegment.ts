import { db } from './db';
import { segments } from './schema';
import { eq, and } from 'drizzle-orm';
import { fetchUpstream } from './telemetry';
import type { Stop, SegmentMode, TransitLeg } from '#lib/types';

const DE_LAT_MIN = 47.2;
const DE_LAT_MAX = 55.1;
const DE_LON_MIN = 5.9;
const DE_LON_MAX = 15.1;

// Public upstream services occasionally hang. Cut them off so one request
// cannot stall a whole segment recompute (the catch blocks fall back).
const ROUTING_TIMEOUT_MS = 10_000;
const TRANSIT_TIMEOUT_MS = 15_000;
const ELEVATION_TIMEOUT_MS = 8_000;

function isInGermany(lat: number, lon: number): boolean {
	return lat >= DE_LAT_MIN && lat <= DE_LAT_MAX && lon >= DE_LON_MIN && lon <= DE_LON_MAX;
}

interface TransitGeoLeg {
	coords: [number, number][];
	mode: string;
	lineName?: string;
	product?: string;
}

interface ComputeResult {
	distanceM: number;
	elevationUpM: number;
	elevationDownM: number;
	travelDurationMinutes: number;
	transitSummary: string | null;
	transitLegs: TransitLeg[] | null;
	walkToStationMin: number | null;
	walkFromStationMin: number | null;
	transfers: number | null;
	walkGeometry: [number, number][] | null;
	driveGeometry: [number, number][] | null;
	transitGeometry: TransitGeoLeg[] | null;
}

export async function computeSegment(
	fromStop: Stop,
	toStop: Stop,
	journeyId: number,
	mode: SegmentMode = 'walk',
	minimumTransferMinutes = 5,
	deutschlandticketOnly = true,
	options: TransitQueryOptions = {}
): Promise<ComputeResult> {
	const result: ComputeResult = {
		distanceM: 0,
		elevationUpM: 0,
		elevationDownM: 0,
		travelDurationMinutes: 0,
		transitSummary: null,
		transitLegs: null,
		walkToStationMin: null,
		walkFromStationMin: null,
		transfers: null,
		walkGeometry: null,
		driveGeometry: null,
		transitGeometry: null
	};

	if (mode === 'walk') {
		// The route and its elevation come from different services and do not depend on
		// each other, so request both at once instead of waiting for one after the other.
		const [walk, elev] = await Promise.all([
			computeOSRMWalk(fromStop, toStop),
			computeElevation(fromStop, toStop)
		]);
		result.distanceM = walk.distanceM;
		result.travelDurationMinutes = walk.travelDurationMinutes;
		result.walkGeometry = walk.geometry;
		result.elevationUpM = elev.up;
		result.elevationDownM = elev.down;
	} else if (mode === 'drive') {
		const drive = await computeOSRMDrive(fromStop, toStop);
		result.distanceM = drive.distanceM;
		result.travelDurationMinutes = drive.travelDurationMinutes;
		result.driveGeometry = drive.geometry;
	} else {
		// transit
		const transit = await computeTransit(
			fromStop,
			toStop,
			minimumTransferMinutes,
			deutschlandticketOnly,
			options
		);
		if (!transit && options.requireConfirmed) throw new NoConfirmedTransitError();
		if (transit) {
			result.travelDurationMinutes = transit.totalDurationMinutes;
			result.transitSummary = transit.summary;
			result.transitLegs = transit.legs;
			result.walkToStationMin = transit.walkToStationMin;
			result.walkFromStationMin = transit.walkFromStationMin;
			result.transfers = transit.transfers;
			result.transitGeometry = transit.geometry;
		}
	}

	// Upsert in DB
	const existing = await db
		.select()
		.from(segments)
		.where(and(eq(segments.fromStopId, fromStop.id), eq(segments.toStopId, toStop.id)))
		.limit(1);

	const row = {
		distanceM: result.distanceM,
		elevationUpM: result.elevationUpM,
		elevationDownM: result.elevationDownM,
		travelDurationMinutes: result.travelDurationMinutes,
		mode,
		transitSummary: result.transitSummary,
		transitLegs: result.transitLegs ? JSON.stringify(result.transitLegs) : null,
		walkToStationMin: result.walkToStationMin,
		walkFromStationMin: result.walkFromStationMin,
		transfers: result.transfers,
		walkGeometry: result.walkGeometry ? JSON.stringify(result.walkGeometry) : null,
		driveGeometry: result.driveGeometry ? JSON.stringify(result.driveGeometry) : null,
		transitGeometry: result.transitGeometry ? JSON.stringify(result.transitGeometry) : null
	};

	if (existing.length > 0) {
		await db.update(segments).set(row).where(eq(segments.id, existing[0].id));
	} else {
		await db
			.insert(segments)
			.values({ journeyId, fromStopId: fromStop.id, toStopId: toStop.id, ...row });
	}

	return result;
}

// ── OSRM Walk (with geometry) ───────────────────────────────────────
async function computeOSRMWalk(from: Stop, to: Stop) {
	try {
		const url = `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}?overview=full&geometries=geojson`;
		const res = await fetchUpstream('osrm-foot', url, {
			signal: AbortSignal.timeout(ROUTING_TIMEOUT_MS)
		});
		const data = await res.json();
		if (data.code === 'Ok' && data.routes?.[0]) {
			const route = data.routes[0];
			const coords: [number, number][] = route.geometry.coordinates.map(
				(c: [number, number]) => [c[1], c[0]] // GeoJSON is [lon,lat], Leaflet is [lat,lon]
			);
			return {
				distanceM: route.distance,
				travelDurationMinutes: route.duration / 60,
				geometry: coords
			};
		}
	} catch {
		/* fall through */
	}
	const d = haversineDistance(from.lat, from.lon, to.lat, to.lon);
	return {
		distanceM: d,
		travelDurationMinutes: d / 83.33,
		geometry: [
			[from.lat, from.lon],
			[to.lat, to.lon]
		] as [number, number][]
	};
}

// ── OSRM Drive (with geometry) ──────────────────────────────────────
async function computeOSRMDrive(from: Stop, to: Stop) {
	try {
		const url = `https://router.project-osrm.org/route/v1/car/${from.lon},${from.lat};${to.lon},${to.lat}?overview=full&geometries=geojson`;
		const res = await fetchUpstream('osrm-car', url, {
			signal: AbortSignal.timeout(ROUTING_TIMEOUT_MS)
		});
		const data = await res.json();
		if (data.code === 'Ok' && data.routes?.[0]) {
			const route = data.routes[0];
			const coords: [number, number][] = route.geometry.coordinates.map((c: [number, number]) => [
				c[1],
				c[0]
			]);
			return {
				distanceM: route.distance,
				travelDurationMinutes: route.duration / 60,
				geometry: coords
			};
		}
	} catch {
		/* fall through */
	}
	const d = haversineDistance(from.lat, from.lon, to.lat, to.lon);
	return {
		distanceM: d,
		travelDurationMinutes: d / 500,
		geometry: [
			[from.lat, from.lon],
			[to.lat, to.lon]
		] as [number, number][]
	};
}

// ── Transit (HAFAS) ─────────────────────────────────────────────────
interface TransitResult {
	totalDurationMinutes: number;
	summary: string;
	legs: TransitLeg[];
	walkToStationMin: number;
	walkFromStationMin: number;
	transfers: number;
	geometry: TransitGeoLeg[];
}

interface TransitQueryOptions {
	referenceTime?: Date;
	earlierThan?: boolean;
	requireConfirmed?: boolean;
}

export class NoConfirmedTransitError extends Error {
	constructor() {
		super('No confirmed transit connection available');
		this.name = 'NoConfirmedTransitError';
	}
}

function legDeparture(leg: any): string | undefined {
	return leg.departure ?? leg.plannedDeparture;
}

function legArrival(leg: any): string | undefined {
	return leg.arrival ?? leg.plannedArrival;
}

function isTimedVehicleLeg(leg: any): boolean {
	if (leg?.walking) return false;
	const product = String(
		leg?.line?.productName ?? leg?.line?.product ?? leg?.product ?? ''
	).toUpperCase();
	if (product === 'OTHER' || product === 'WALK') return false;
	const hasTimedSchedule = Boolean(legDeparture(leg) && legArrival(leg));
	const hasVehicleIdentity = Boolean(
		leg?.line || leg?.tripId || leg?.public || leg?.direction || leg?.product
	);
	return hasTimedSchedule && hasVehicleIdentity;
}

function isTransitousVehicleLeg(leg: any): boolean {
	const mode = String(leg?.mode ?? '').toUpperCase();
	return [
		'BUS',
		'COACH',
		'SUBWAY',
		'METRO',
		'SUBURBAN',
		'TRAM',
		'STREETCAR',
		'RAIL',
		'REGIONAL_RAIL',
		'HIGHSPEED_RAIL',
		'FERRY',
		'TAXI'
	].includes(mode);
}

async function computeTransit(
	from: Stop,
	to: Stop,
	minimumTransferMinutes: number,
	deutschlandticketOnly: boolean,
	options: TransitQueryOptions
): Promise<TransitResult | null> {
	const bothInGermany = isInGermany(from.lat, from.lon) && isInGermany(to.lat, to.lon);
	if (bothInGermany) {
		try {
			return await computeTransitHAFAS(
				from,
				to,
				minimumTransferMinutes,
				deutschlandticketOnly,
				options
			);
		} catch (err) {
			console.error('DB Transport REST transit failed:', err);
		}
	}
	// For regular transit recalculations a confirmed Transitous result is a valid fallback.
	// A previous/next alternative is time-bound, though, and Transitous currently has no
	// matching reference-time token in this request, so keep that selection unchanged.
	if (options.requireConfirmed && options.referenceTime) return null;

	try {
		return await computeTransitTransitous(from, to, minimumTransferMinutes, deutschlandticketOnly);
	} catch (err) {
		console.error('Transitous transit fallback failed:', err);
		return null;
	}
}

/**
 * Query HAFAS with end-point coordinates so it can compare reachable bus and rail stops.
 * Only timed responses with at least one actual vehicle leg count as confirmed transit.
 * Deutschlandticket: nationalExpress=false (no ICE), national=false (no IC/EC).
 */
async function computeTransitHAFAS(
	from: Stop,
	to: Stop,
	minimumTransferMinutes: number,
	deutschlandticketOnly: boolean,
	options: TransitQueryOptions
): Promise<TransitResult> {
	const requestedAt = Date.now();
	const params = new URLSearchParams({
		'from.latitude': String(from.lat),
		'from.longitude': String(from.lon),
		'from.address': from.name,
		'to.latitude': String(to.lat),
		'to.longitude': String(to.lon),
		'to.address': to.name,
		results: '6',
		transferTime: String(Math.max(0, Math.min(30, Math.round(minimumTransferMinutes)))),
		startWithWalking: 'true',
		nationalExpress: deutschlandticketOnly ? 'false' : 'true',
		national: deutschlandticketOnly ? 'false' : 'true',
		deutschlandTicketConnectionsOnly: deutschlandticketOnly ? 'true' : 'false',
		bus: 'true',
		subway: 'true',
		suburban: 'true',
		tram: 'true',
		regional: 'true',
		regionalExpress: 'true',
		stopovers: 'true',
		polylines: 'true',
		language: 'en'
	});

	if (options.referenceTime) {
		const offsetMinutes = options.earlierThan ? -240 : 1;
		params.set(
			'departure',
			new Date(options.referenceTime.getTime() + offsetMinutes * 60_000).toISOString()
		);
	}

	const url = `https://v6.db.transport.rest/journeys?${params}`;

	const res = await fetchUpstream('hafas', url, {
		headers: { Accept: 'application/json', 'User-Agent': 'JourneyPlanner/1.0' },
		signal: AbortSignal.timeout(TRANSIT_TIMEOUT_MS)
	});

	if (!res.ok) {
		const body = await res.text().catch(() => '');
		console.error('HAFAS error body:', body.slice(0, 500));
		throw new Error(`HAFAS ${res.status}: ${body.slice(0, 200)}`);
	}

	const data = await res.json();

	if (!data.journeys?.length) {
		throw new Error('HAFAS returned 0 journeys');
	}

	const candidates = data.journeys
		.map((journey: any) => {
			const legs = Array.isArray(journey.legs) ? journey.legs : [];
			const transportLegs = legs.filter(isTimedVehicleLeg);
			const lastArrival = legs.at(-1)?.arrival ?? legs.at(-1)?.plannedArrival;
			const arrivalTime = lastArrival ? new Date(lastArrival).getTime() : Number.NaN;
			const firstDeparture = transportLegs[0]
				? new Date(legDeparture(transportLegs[0])!).getTime()
				: Number.NaN;
			return {
				journey,
				confirmed: transportLegs.length > 0 && Number.isFinite(arrivalTime),
				score: arrivalTime - requestedAt,
				firstDeparture
			};
		})
		.filter(
			(candidate: { confirmed: boolean; firstDeparture: number }) =>
				candidate.confirmed &&
				(!options.referenceTime ||
					(options.earlierThan
						? candidate.firstDeparture < options.referenceTime.getTime()
						: candidate.firstDeparture > options.referenceTime.getTime()))
		)
		.sort(
			(
				a: { score: number; firstDeparture: number },
				b: { score: number; firstDeparture: number }
			) =>
				options.referenceTime
					? options.earlierThan
						? b.firstDeparture - a.firstDeparture
						: a.firstDeparture - b.firstDeparture
					: a.score - b.score
		);

	if (candidates.length === 0) {
		throw new Error('HAFAS returned no confirmed transport journey');
	}

	const j = candidates[0].journey;
	const rawLegs: any[] = j.legs ?? [];

	// Resolve every leg's geometry first: the legs are independent, so their (often
	// several) upstream requests can overlap instead of being awaited one by one.
	const legGeometry = await Promise.all(rawLegs.map(resolveLegGeometry));

	// Parse legs + build geometry
	const legs: TransitLeg[] = [];
	const geometry: TransitGeoLeg[] = [];

	for (const [index, l] of rawLegs.entries()) {
		const dep = legDeparture(l);
		const arr = legArrival(l);
		const durMin = dep && arr ? (new Date(arr).getTime() - new Date(dep).getTime()) / 60000 : 0;

		const originLat = l.origin?.location?.latitude;
		const originLon = l.origin?.location?.longitude;
		const destLat = l.destination?.location?.latitude;
		const destLon = l.destination?.location?.longitude;

		const legCoords = legGeometry[index];

		if (l.walking) {
			legs.push({
				type: 'walking',
				departure: dep,
				arrival: arr,
				departureStation: l.origin?.name,
				arrivalStation: l.destination?.name,
				departureStationId: l.origin?.id ? String(l.origin.id) : undefined,
				arrivalStationId: l.destination?.id ? String(l.destination.id) : undefined,
				departureLat: originLat,
				departureLon: originLon,
				arrivalLat: destLat,
				arrivalLon: destLon,
				durationMinutes: Math.round(durMin),
				distanceM: l.distance ?? undefined,
				polyline: legCoords.length >= 2 ? legCoords : undefined
			});
			if (legCoords.length >= 2) {
				geometry.push({ coords: legCoords, mode: 'walking' });
			}
		} else if (isTimedVehicleLeg(l)) {
			const productName = l.line?.productName ?? l.line?.product ?? l.product ?? l.line?.mode ?? '';
			const rawLineName = l.line?.name ?? l.line?.fahrtNr ?? l.line?.id ?? '';
			const hasOwnRoutePrefix = /^(ICE|IC|EC|RE|RB|S|U|Bus|FlixBus)\b/i.test(rawLineName);
			const lineName =
				rawLineName &&
				productName &&
				!hasOwnRoutePrefix &&
				!rawLineName.toLowerCase().startsWith(productName.toLowerCase())
					? `${productName} ${rawLineName}`
					: rawLineName || productName || 'ÖPNV';

			legs.push({
				type: 'transport',
				lineName,
				product: productName,
				direction: l.direction ?? '',
				departure: dep,
				arrival: arr,
				departureStation: l.origin?.name ?? '',
				arrivalStation: l.destination?.name ?? '',
				departureStationId: l.origin?.id ? String(l.origin.id) : undefined,
				arrivalStationId: l.destination?.id ? String(l.destination.id) : undefined,
				departureLat: originLat,
				departureLon: originLon,
				arrivalLat: destLat,
				arrivalLon: destLon,
				durationMinutes: Math.round(durMin),
				platform: l.departurePlatform ?? l.plannedDeparturePlatform ?? undefined,
				polyline: legCoords.length >= 2 ? legCoords : undefined
			});
			if (legCoords.length >= 2) {
				geometry.push({
					coords: legCoords,
					mode: 'transport',
					lineName: lineName || productName,
					product: productName
				});
			}
		}
	}

	// Summary: clean line names, deduplicated
	const transportLegs = legs.filter((l) => l.type === 'transport');
	const lineNames = transportLegs.map((l) => {
		const p = l.product ?? '';
		const n = l.lineName ?? '';
		// A route prefix (e.g. RB 93) is authoritative even when the provider product differs.
		if (/^(ICE|IC|EC|RE|RB|S|U|Bus|FlixBus)\b/i.test(n)) return n;
		if (n && p && n.toLowerCase().startsWith(p.toLowerCase())) return n;
		// If they're different (e.g. product "S", name "8"), combine
		if (p && n) return `${p} ${n}`;
		return n || p || 'Öffi';
	});
	const summary = lineNames.length ? lineNames.join(' → ') : 'Öffi';
	const transfers = Math.max(0, transportLegs.length - 1);

	// Walk times: from user stop coords to departure station, and from arrival station to user stop coords
	// Use OSRM foot for accuracy, with HAFAS walking legs as fallback
	const walkingMinutes = (leg: any): number => {
		const dep = legDeparture(leg);
		const arr = legArrival(leg);
		return dep && arr ? Math.round((new Date(arr).getTime() - new Date(dep).getTime()) / 60000) : 0;
	};

	// HAFAS walking leg at start?
	let walkToStationMin = rawLegs.length > 0 && rawLegs[0].walking ? walkingMinutes(rawLegs[0]) : 0;
	// HAFAS walking leg at end?
	let walkFromStationMin =
		rawLegs.length > 1 && rawLegs[rawLegs.length - 1].walking
			? walkingMinutes(rawLegs[rawLegs.length - 1])
			: 0;

	// Fill the gaps from the actual stop coords. Both ends are independent, so query them
	// together instead of waiting for one OSRM round trip after the other.
	const firstStation = rawLegs.find(isTimedVehicleLeg)?.origin?.location;
	const lastStation = [...rawLegs].reverse().find(isTimedVehicleLeg)?.destination?.location;
	const [osrmWalkTo, osrmWalkFrom] = await Promise.all([
		walkToStationMin === 0 && firstStation?.latitude && firstStation?.longitude
			? walkDurationOSRM(from.lat, from.lon, firstStation.latitude, firstStation.longitude)
			: Promise.resolve(null),
		walkFromStationMin === 0 && lastStation?.latitude && lastStation?.longitude
			? walkDurationOSRM(lastStation.latitude, lastStation.longitude, to.lat, to.lon)
			: Promise.resolve(null)
	]);
	if (osrmWalkTo !== null) walkToStationMin = osrmWalkTo;
	if (osrmWalkFrom !== null) walkFromStationMin = osrmWalkFrom;

	// Total: train time + walking
	const firstDep = rawLegs[0]?.departure ?? rawLegs[0]?.plannedDeparture;
	const lastArr =
		rawLegs[rawLegs.length - 1]?.arrival ?? rawLegs[rawLegs.length - 1]?.plannedArrival;
	const trainDuration =
		firstDep && lastArr
			? Math.round((new Date(lastArr).getTime() - new Date(firstDep).getTime()) / 60000)
			: 30;

	// If HAFAS already included walk legs in its duration, don't double-count
	const hafasIncludesWalk = rawLegs[0]?.walking || rawLegs[rawLegs.length - 1]?.walking;
	const totalDuration = hafasIncludesWalk
		? trainDuration
		: trainDuration + walkToStationMin + walkFromStationMin;

	return {
		totalDurationMinutes: totalDuration,
		summary,
		legs,
		walkToStationMin,
		walkFromStationMin,
		transfers,
		geometry
	};
}

function coordinatesFromHafasShape(shape: any): [number, number][] {
	const coords: [number, number][] = [];
	const collect = (geometry: any) => {
		if (!geometry) return;
		if (geometry.type === 'FeatureCollection') {
			for (const feature of geometry.features ?? []) collect(feature?.geometry);
			return;
		}
		if (geometry.type === 'Feature') return collect(geometry.geometry);
		if (geometry.type === 'GeometryCollection') {
			for (const item of geometry.geometries ?? []) collect(item);
			return;
		}
		if (geometry.type === 'LineString') {
			for (const point of geometry.coordinates ?? []) coords.push([point[1], point[0]]);
		}
	};
	collect(shape);
	return coords;
}

/**
 * The best geometry available for one HAFAS leg, trying the cheap inline shapes
 * first and only then the network (trip polyline, walking route). Extracted so the
 * legs can be resolved in parallel; each leg's fallback order stays the same.
 */
async function resolveLegGeometry(l: any): Promise<[number, number][]> {
	let legCoords = coordinatesFromHafasShape(l.polyline);
	if (legCoords.length < 2 && l.tripId) legCoords = await fetchTripGeometry(l.tripId);

	// 1. GeoJSON FeatureCollection polyline (v6.db.transport.rest format)
	if (legCoords.length < 2 && l.polyline?.features?.length) {
		for (const f of l.polyline.features) {
			const g = f.geometry;
			if (g?.type === 'Point' && g.coordinates) {
				legCoords.push([g.coordinates[1], g.coordinates[0]]);
			} else if (g?.type === 'LineString' && g.coordinates) {
				for (const c of g.coordinates) legCoords.push([c[1], c[0]]);
			}
		}
	}
	// 2. Encoded polyline string (Google format)
	if (legCoords.length < 2 && typeof l.polyline === 'string') {
		legCoords = decodePolyline(l.polyline);
	}
	// 3. Stopovers
	if (legCoords.length < 2 && l.stopovers?.length) {
		for (const s of l.stopovers) {
			const lat = s.stop?.location?.latitude;
			const lon = s.stop?.location?.longitude;
			if (lat && lon) legCoords.push([lat, lon]);
		}
	}
	// 4. Walking needs a real footpath; vehicle legs must never fall back to a straight line.
	const originLat = l.origin?.location?.latitude;
	const originLon = l.origin?.location?.longitude;
	const destLat = l.destination?.location?.latitude;
	const destLon = l.destination?.location?.longitude;
	if (l.walking && legCoords.length < 2 && originLat && originLon && destLat && destLon) {
		legCoords = await fetchWalkingGeometry(originLat, originLon, destLat, destLon);
	}
	return legCoords;
}

async function fetchTripGeometry(tripId: string): Promise<[number, number][]> {
	try {
		const res = await fetchUpstream(
			'hafas-trip',
			`https://v6.db.transport.rest/trips/${encodeURIComponent(tripId)}?polyline=true&stopovers=true`,
			{
				headers: { Accept: 'application/json', 'User-Agent': 'JourneyPlanner/1.0' },
				signal: AbortSignal.timeout(TRANSIT_TIMEOUT_MS)
			}
		);
		if (!res.ok) return [];
		const trip = await res.json();
		const geometry = coordinatesFromHafasShape(trip.polyline);
		if (geometry.length >= 2) return geometry;
		return (trip.stopovers ?? [])
			.map((stopover: any) => {
				const location = stopover.stop?.location ?? stopover.location;
				return location?.latitude != null && location?.longitude != null
					? ([location.latitude, location.longitude] as [number, number])
					: null;
			})
			.filter((point: [number, number] | null): point is [number, number] => point !== null);
	} catch {
		return [];
	}
}

async function fetchWalkingGeometry(
	fromLat: number,
	fromLon: number,
	toLat: number,
	toLon: number
): Promise<[number, number][]> {
	try {
		const res = await fetchUpstream(
			'osrm-foot',
			`https://routing.openstreetmap.de/routed-foot/route/v1/driving/${fromLon},${fromLat};${toLon},${toLat}?overview=full&geometries=geojson`,
			{ signal: AbortSignal.timeout(ROUTING_TIMEOUT_MS) }
		);
		const data = await res.json();
		return data.code === 'Ok' && data.routes?.[0]?.geometry?.coordinates
			? data.routes[0].geometry.coordinates.map(
					(coord: [number, number]) => [coord[1], coord[0]] as [number, number]
				)
			: [];
	} catch {
		return [];
	}
}

/**
 * Community-run Transitous/MOTIS fallback for the free/open and non-commercial use case.
 * It receives the same stored minimum transfer time as DB Transport REST.
 */
async function computeTransitTransitous(
	from: Stop,
	to: Stop,
	minimumTransferMinutes: number,
	deutschlandticketOnly: boolean
): Promise<TransitResult> {
	const params = new URLSearchParams({
		fromPlace: `${from.lat},${from.lon}`,
		toPlace: `${to.lat},${to.lon}`,
		minTransferTime: String(Math.max(0, Math.min(30, Math.round(minimumTransferMinutes)))),
		preTransitModes: 'WALK',
		postTransitModes: 'WALK',
		transitModes: 'TRANSIT',
		directModes: '',
		detailedLegs: 'true'
	});
	const res = await fetchUpstream(
		'transitous',
		`https://api.transitous.org/api/v6/plan?${params}`,
		{
			headers: {
				Accept: 'application/json',
				'User-Agent': 'travel-sv/1.0 (https://github.com/PXNX/travel-sv)'
			},
			signal: AbortSignal.timeout(TRANSIT_TIMEOUT_MS)
		}
	);
	if (!res.ok) throw new Error(`Transitous ${res.status}`);

	const data = await res.json();
	const candidates = (data.itineraries ?? [])
		.filter(
			(itinerary: any) =>
				Array.isArray(itinerary.legs) && itinerary.legs.some(isTransitousVehicleLeg)
		)
		.filter(
			(itinerary: any) =>
				!deutschlandticketOnly ||
				itinerary.legs.every(
					(leg: any) =>
						leg.mode !== 'LONG_DISTANCE' &&
						!/\b(ICE|IC|EC|FLX)\b/i.test(`${leg.routeShortName ?? ''} ${leg.displayName ?? ''}`)
				)
		)
		.sort((a: any, b: any) => new Date(a.endTime).getTime() - new Date(b.endTime).getTime());
	if (candidates.length === 0)
		throw new Error('Transitous returned no confirmed transport journey');

	const itinerary = candidates[0];
	const rawLegs: any[] = itinerary.legs;
	const legs: TransitLeg[] = [];
	const geometry: TransitGeoLeg[] = [];

	for (const leg of rawLegs) {
		const departure = leg.startTime ?? leg.from?.departure ?? leg.from?.scheduledDeparture;
		const arrival = leg.endTime ?? leg.to?.arrival ?? leg.to?.scheduledArrival;
		const durationMinutes = Math.round((leg.duration ?? 0) / 60);
		const coords = leg.legGeometry?.points
			? decodePolyline(leg.legGeometry.points, leg.legGeometry.precision ?? 6)
			: undefined;

		if (leg.mode === 'WALK') {
			legs.push({
				type: 'walking',
				departure,
				arrival,
				departureStation: leg.from?.name,
				arrivalStation: leg.to?.name,
				departureStationId: leg.from?.id ? String(leg.from.id) : undefined,
				arrivalStationId: leg.to?.id ? String(leg.to.id) : undefined,
				departureLat: leg.from?.lat,
				departureLon: leg.from?.lon,
				arrivalLat: leg.to?.lat,
				arrivalLon: leg.to?.lon,
				durationMinutes,
				distanceM: leg.distance ?? undefined,
				polyline: coords
			});
			if (coords && coords.length >= 2) geometry.push({ coords, mode: 'walking' });
			continue;
		}

		if (!isTransitousVehicleLeg(leg)) continue;
		const product = leg.mode ?? 'TRANSIT';
		const lineName = leg.routeShortName ?? leg.displayName ?? leg.routeLongName ?? product;
		legs.push({
			type: 'transport',
			lineName,
			product,
			direction: leg.headsign ?? '',
			departure,
			arrival,
			departureStation: leg.from?.name ?? '',
			arrivalStation: leg.to?.name ?? '',
			departureStationId: leg.from?.id ? String(leg.from.id) : undefined,
			arrivalStationId: leg.to?.id ? String(leg.to.id) : undefined,
			departureLat: leg.from?.lat,
			departureLon: leg.from?.lon,
			arrivalLat: leg.to?.lat,
			arrivalLon: leg.to?.lon,
			durationMinutes,
			polyline: coords
		});
		if (coords && coords.length >= 2)
			geometry.push({ coords, mode: 'transport', lineName, product });
	}

	const transportLegs = legs.filter((leg) => leg.type === 'transport');
	if (transportLegs.length === 0) throw new Error('Transitous itinerary contains no vehicle leg');
	const first = rawLegs[0];
	const last = rawLegs.at(-1);

	return {
		totalDurationMinutes: Math.round((itinerary.duration ?? 0) / 60),
		summary: transportLegs.map((leg) => leg.lineName || leg.product || 'ÖPNV').join(' → '),
		legs,
		walkToStationMin: first?.mode === 'WALK' ? Math.round((first.duration ?? 0) / 60) : 0,
		walkFromStationMin: last?.mode === 'WALK' ? Math.round((last.duration ?? 0) / 60) : 0,
		transfers: itinerary.transfers ?? Math.max(0, transportLegs.length - 1),
		geometry
	};
}

async function walkDurationOSRM(
	fromLat: number,
	fromLon: number,
	toLat: number,
	toLon: number
): Promise<number> {
	try {
		const url = `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${fromLon},${fromLat};${toLon},${toLat}?overview=false`;
		const res = await fetchUpstream('osrm-foot', url, {
			signal: AbortSignal.timeout(ROUTING_TIMEOUT_MS)
		});
		const data = await res.json();
		if (data.code === 'Ok' && data.routes?.[0]) return Math.round(data.routes[0].duration / 60);
	} catch {
		/* fall through */
	}
	return Math.round(haversineDistance(fromLat, fromLon, toLat, toLon) / 83.33);
}

// ── Elevation ───────────────────────────────────────────────────────
async function computeElevation(from: Stop, to: Stop): Promise<{ up: number; down: number }> {
	try {
		const url = `https://api.open-elevation.com/api/v1/lookup?locations=${from.lat},${from.lon}|${to.lat},${to.lon}`;
		const res = await fetchUpstream('elevation', url, {
			signal: AbortSignal.timeout(ELEVATION_TIMEOUT_MS)
		});
		const data = await res.json();
		if (data.results?.length === 2) {
			const diff = data.results[1].elevation - data.results[0].elevation;
			return { up: Math.max(0, diff), down: Math.abs(Math.min(0, diff)) };
		}
	} catch {
		/* ignore */
	}
	return { up: 0, down: 0 };
}

// Decode Google encoded polyline → [lat, lon][]
function decodePolyline(encoded: string, precision = 5): [number, number][] {
	const points: [number, number][] = [];
	let i = 0,
		lat = 0,
		lon = 0;
	while (i < encoded.length) {
		let shift = 0,
			result = 0,
			byte: number;
		do {
			byte = encoded.charCodeAt(i++) - 63;
			result |= (byte & 0x1f) << shift;
			shift += 5;
		} while (byte >= 0x20);
		lat += result & 1 ? ~(result >> 1) : result >> 1;
		shift = 0;
		result = 0;
		do {
			byte = encoded.charCodeAt(i++) - 63;
			result |= (byte & 0x1f) << shift;
			shift += 5;
		} while (byte >= 0x20);
		lon += result & 1 ? ~(result >> 1) : result >> 1;
		const factor = 10 ** precision;
		points.push([lat / factor, lon / factor]);
	}
	return points;
}

function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
	const R = 6371000;
	const dLat = ((lat2 - lat1) * Math.PI) / 180;
	const dLon = ((lon2 - lon1) * Math.PI) / 180;
	const a =
		Math.sin(dLat / 2) ** 2 +
		Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
	return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
