import type { SegmentMode } from '#lib/types';

/**
 * Line colours for German public transport products, keyed by Öffi product code.
 * Each one keeps at least 4.5:1 against the text colour `transitTextColor` picks.
 */
const TRANSIT_PRODUCT_COLORS: Record<string, string> = {
	S: '#007a44',
	RE: '#6b7280',
	RB: '#6b7280',
	ARV: '#6b7280',
	MEX: '#6b7280',
	IRE: '#6b7280',
	ICE: '#d81a21',
	IC: '#d81a21',
	EC: '#d81a21',
	FLX: '#d81a21',
	Bus: '#a0158a',
	STR: '#d6a100',
	U: '#2e5ea8'
};

const TRANSIT_PRODUCT_ALIASES: Record<string, string> = {
	SUBWAY: 'U',
	METRO: 'U',
	SUBURBAN: 'S',
	SBAHN: 'S',
	BUS: 'Bus',
	TRAM: 'STR',
	STREETCAR: 'STR',
	HIGHSPEED_RAIL: 'ICE',
	RAIL: 'RB',
	REGIONAL: 'RB',
	REGIONAL_EXPRESS: 'RE'
};

export const TRANSIT_FALLBACK_COLOR = '#2563eb';

export function transitColor(product?: string): string {
	if (!product) return TRANSIT_FALLBACK_COLOR;
	const upper = product.toUpperCase();
	const key = TRANSIT_PRODUCT_ALIASES[upper] ?? upper;
	return TRANSIT_PRODUCT_COLORS[key] ?? TRANSIT_FALLBACK_COLOR;
}

/** The app's ink colour, used as the dark option for text on a line colour. */
const INK = '#172a45';

const channelLuminance = (value: number): number => {
	const s = value / 255;
	return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

const relativeLuminance = (hex: string): number => {
	const [r, g, b] = [1, 3, 5].map((i) => channelLuminance(parseInt(hex.slice(i, i + 2), 16)));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrastRatio = (a: string, b: string): number => {
	const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
};

/** White or ink, whichever is more readable on the product's line colour. */
export function transitTextColor(product?: string): string {
	const background = transitColor(product);
	return contrastRatio(background, '#ffffff') >= contrastRatio(background, INK) ? '#ffffff' : INK;
}

/** Map polyline colours per segment mode. `walking` covers walk legs inside a transit segment. */
export const SEGMENT_MODE_COLORS: Record<string, string> = {
	walk: '#22c55e',
	transit: '#3b82f6',
	drive: '#f59e0b',
	walking: '#94a3b8'
};

/** Tailwind classes used to tint segment chips so a mode reads the same everywhere. */
export const SEGMENT_MODE_STYLES: Record<SegmentMode, { border: string; bg: string; dot: string }> =
	{
		walk: { border: 'border-[#2f7d58]/35', bg: 'bg-[#f1f6f1]', dot: 'bg-[#2f7d58]' },
		transit: { border: 'border-[#2e5ea8]/35', bg: 'bg-[#eef3f9]', dot: 'bg-[#2e5ea8]' },
		drive: { border: 'border-[#b0781b]/40', bg: 'bg-[#faf3e6]', dot: 'bg-[#b0781b]' }
	};
