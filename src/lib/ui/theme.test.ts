import { describe, it, expect } from 'vitest';
import {
	SEGMENT_MODE_STYLES,
	TRANSIT_FALLBACK_COLOR,
	transitColor,
	transitTextColor
} from './theme';

describe('transitColor', () => {
	it('returns the line colour for a known product', () => {
		expect(transitColor('ICE')).toBe('#d81a21');
		expect(transitColor('S')).toBe('#007a44');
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

describe('transitTextColor', () => {
	const luminance = (hex: string) => {
		const [r, g, b] = [1, 3, 5]
			.map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
			.map((s) => (s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4));
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	};
	const contrast = (a: string, b: string) => {
		const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
		return (hi + 0.05) / (lo + 0.05);
	};

	it('keeps every line colour readable at 4.5:1 or better', () => {
		const products = [
			'S',
			'RE',
			'RB',
			'ARV',
			'MEX',
			'IRE',
			'ICE',
			'IC',
			'EC',
			'FLX',
			'Bus',
			'STR',
			'U',
			'HOVERCRAFT'
		];
		for (const product of products) {
			expect(
				contrast(transitColor(product), transitTextColor(product)),
				product
			).toBeGreaterThanOrEqual(4.5);
		}
	});

	it('uses white on dark line colours and ink on light ones', () => {
		expect(transitTextColor('ICE')).toBe('#ffffff');
		expect(transitTextColor('U')).toBe('#ffffff');
		expect(transitTextColor('STR')).toBe('#172a45');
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
