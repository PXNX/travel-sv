import { describe, it, expect } from 'vitest';
import { boundsOf, projectPoints, sparklinePath } from './geometry';

const BERLIN = { lat: 52.5251, lon: 13.3694 };
const HAMBURG = { lat: 53.5528, lon: 10.0067 };
const MUNICH = { lat: 48.1374, lon: 11.5755 };

describe('boundsOf', () => {
	it('returns null for an empty list', () => {
		expect(boundsOf([])).toBeNull();
	});

	it('returns a point box for a single coordinate', () => {
		expect(boundsOf([BERLIN])).toEqual({
			minLat: BERLIN.lat,
			maxLat: BERLIN.lat,
			minLon: BERLIN.lon,
			maxLon: BERLIN.lon
		});
	});

	it('spans every coordinate', () => {
		const bounds = boundsOf([BERLIN, HAMBURG, MUNICH]);
		expect(bounds).toEqual({
			minLat: MUNICH.lat,
			maxLat: HAMBURG.lat,
			minLon: HAMBURG.lon,
			maxLon: BERLIN.lon
		});
	});

	it('skips non-finite coordinates and returns null when nothing is left', () => {
		expect(boundsOf([{ lat: NaN, lon: 1 }])).toBeNull();
		expect(boundsOf([{ lat: 1, lon: Infinity }])).toBeNull();
		expect(boundsOf([BERLIN, { lat: NaN, lon: NaN }])).toEqual(boundsOf([BERLIN]));
	});
});

describe('projectPoints', () => {
	it('returns an empty list without coordinates', () => {
		expect(projectPoints([], 100, 100)).toEqual([]);
	});

	it('centres a single point in the box', () => {
		expect(projectPoints([BERLIN], 100, 60, 10)).toEqual([{ x: 50, y: 30 }]);
	});

	it('keeps every point inside the padded box', () => {
		const width = 120;
		const height = 80;
		const padding = 6;
		for (const point of projectPoints([BERLIN, HAMBURG, MUNICH], width, height, padding)) {
			expect(point.x).toBeGreaterThanOrEqual(padding);
			expect(point.x).toBeLessThanOrEqual(width - padding);
			expect(point.y).toBeGreaterThanOrEqual(padding);
			expect(point.y).toBeLessThanOrEqual(height - padding);
		}
	});

	it('puts north above south', () => {
		const [south, north] = projectPoints([MUNICH, HAMBURG], 100, 100, 0);
		expect(north.y).toBeLessThan(south.y);
	});

	it('centres a flat route on the unused axis', () => {
		const flat = [
			{ lat: 50, lon: 10 },
			{ lat: 50, lon: 12 }
		];
		const points = projectPoints(flat, 100, 100, 0);
		expect(points.every((p) => p.y === 50)).toBe(true);
	});
});

describe('sparklinePath', () => {
	it('is empty without coordinates', () => {
		expect(sparklinePath([])).toBe('');
	});

	it('starts with a move command and continues with lines', () => {
		const path = sparklinePath([BERLIN, HAMBURG, MUNICH]);
		expect(path.startsWith('M')).toBe(true);
		expect(path.match(/L/g)).toHaveLength(2);
	});

	it('rounds coordinates to one decimal', () => {
		expect(sparklinePath([BERLIN, HAMBURG])).toMatch(
			/^M\d+(\.\d)? \d+(\.\d)? L\d+(\.\d)? \d+(\.\d)?$/
		);
	});
});
