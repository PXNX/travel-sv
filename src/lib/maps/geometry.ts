/** Pure geometry helpers shared by the map and sparkline components. */

export interface LatLon {
	lat: number;
	lon: number;
}

export interface GeoBounds {
	minLat: number;
	maxLat: number;
	minLon: number;
	maxLon: number;
}

export interface Point {
	x: number;
	y: number;
}

/** Bounding box of a coordinate list, or null when there is nothing to draw. */
export function boundsOf(coords: LatLon[]): GeoBounds | null {
	if (coords.length === 0) return null;
	let minLat = Infinity;
	let maxLat = -Infinity;
	let minLon = Infinity;
	let maxLon = -Infinity;
	for (const { lat, lon } of coords) {
		if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
		minLat = Math.min(minLat, lat);
		maxLat = Math.max(maxLat, lat);
		minLon = Math.min(minLon, lon);
		maxLon = Math.max(maxLon, lon);
	}
	if (!Number.isFinite(minLat) || !Number.isFinite(minLon)) return null;
	return { minLat, maxLat, minLon, maxLon };
}

/**
 * Project coordinates into a `width` x `height` box with `padding` on every
 * side. Degenerate axes (all points on one line, or a single point) are centred
 * instead of dividing by zero.
 */
export function projectPoints(
	coords: LatLon[],
	width: number,
	height: number,
	padding = 4
): Point[] {
	const bounds = boundsOf(coords);
	if (!bounds) return [];
	const innerW = Math.max(1, width - padding * 2);
	const innerH = Math.max(1, height - padding * 2);
	const lonSpan = bounds.maxLon - bounds.minLon;
	const latSpan = bounds.maxLat - bounds.minLat;

	return coords
		.filter(({ lat, lon }) => Number.isFinite(lat) && Number.isFinite(lon))
		.map(({ lat, lon }) => ({
			x: padding + (lonSpan === 0 ? innerW / 2 : ((lon - bounds.minLon) / lonSpan) * innerW),
			y: padding + (latSpan === 0 ? innerH / 2 : ((bounds.maxLat - lat) / latSpan) * innerH)
		}));
}

/** SVG path data for a route line through the projected points. */
export function sparklinePath(coords: LatLon[], width = 96, height = 64, padding = 6): string {
	const points = projectPoints(coords, width, height, padding);
	if (points.length === 0) return '';
	return points
		.map(({ x, y }, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
		.join(' ');
}
