import { describe, it, expect } from 'vitest';
import { changelog, changelogByDate, formatChangelogDate } from './changelog';

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

describe('changelog data', () => {
	it('has at least one entry', () => {
		expect(changelog.length).toBeGreaterThan(0);
	});

	it('uses one unique UTC day per entry', () => {
		const dates = changelog.map((entry) => entry.date);
		expect(new Set(dates).size).toBe(dates.length);
		for (const date of dates) expect(date).toMatch(ISO_DAY);
	});

	it('only contains valid dates', () => {
		for (const entry of changelog) {
			const parsed = new Date(`${entry.date}T00:00:00Z`);
			expect(Number.isNaN(parsed.getTime()), entry.date).toBe(false);
			expect(parsed.toISOString().slice(0, 10)).toBe(entry.date);
		}
	});

	it('lists at least one non-empty change per entry', () => {
		for (const entry of changelog) {
			const all = [...entry.added, ...entry.improved];
			expect(all.length, entry.date).toBeGreaterThan(0);
			for (const change of all) {
				expect(change.trim().length, entry.date).toBeGreaterThan(0);
			}
		}
	});

	it('has no duplicated change lines within an entry', () => {
		for (const entry of changelog) {
			const all = [...entry.added, ...entry.improved];
			expect(new Set(all).size, entry.date).toBe(all.length);
		}
	});
});

describe('changelogByDate', () => {
	it('is sorted newest first', () => {
		const dates = changelogByDate.map((entry) => entry.date);
		expect(dates).toEqual([...dates].sort((a, b) => b.localeCompare(a)));
	});

	it('contains every entry', () => {
		expect(changelogByDate.length).toBe(changelog.length);
	});
});

describe('formatChangelogDate', () => {
	it('formats the UTC day without shifting it', () => {
		expect(formatChangelogDate('2026-12-12')).toBe('December 12, 2026');
		expect(formatChangelogDate('2026-01-01')).toBe('January 1, 2026');
	});
});
