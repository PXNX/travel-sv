import { describe, it, expect } from 'vitest';
import { SEGMENT_MODE_STYLES, TRANSIT_FALLBACK_COLOR, transitColor } from './theme';

describe('transitColor', () => {
	it('returns the line colour for a known product', () => {
		expect(transitColor('ICE')).toBe('#ec1c24');
		expect(transitColor('S')).toBe('#008d4f');
		expect(transitColor('Bus')).toBe('#a0158a');
		expect(transitColor('U')).toBe('#2e5ea8');
	});

	it('is case insensitive', () => {
		expect(transitColor('ice')).toBe(transitColor('ICE'));
		expect(transitColor('bus')).toBe(transitColor('Bus'));
	});

	it('maps product aliases to their canonical colour', () => {
		expect(transitColor('SUBWAY')).toBe(transitColor('U'));
		expect(transitColor('METRO')).toBe(transitColor('U'));
		expect(transitColor('SUBURBAN')).toBe(transitColor('S'));
		expect(transitColor('HIGHSPEED_RAIL')).toBe(transitColor('ICE'));
		expect(transitColor('TRAM')).toBe(transitColor('STR'));
		expect(transitColor('REGIONAL_EXPRESS')).toBe(transitColor('RE'));
	});

	it('falls back for unknown, empty or missing products', () => {
		expect(transitColor(undefined)).toBe(TRANSIT_FALLBACK_COLOR);
		expect(transitColor('')).toBe(TRANSIT_FALLBACK_COLOR);
		expect(transitColor('HOVERCRAFT')).toBe(TRANSIT_FALLBACK_COLOR);
	});
});

describe('SEGMENT_MODE_STYLES', () => {
	it('has a complete style for every travel mode', () => {
		for (const mode of ['walk', 'transit', 'drive'] as const) {
			const style = SEGMENT_MODE_STYLES[mode];
			expect(style, mode).toBeDefined();
			expect(style.border).toBeTruthy();
			expect(style.bg).toBeTruthy();
			expect(style.dot).toBeTruthy();
		}
	});
});
