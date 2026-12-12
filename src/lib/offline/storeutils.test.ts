import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPersistentState } from './storeutils';

beforeEach(() => {
	localStorage.clear();
	vi.restoreAllMocks();
});

describe('createPersistentState', () => {
	it('returns the default when nothing is stored', () => {
		const [value] = createPersistentState('missing', { count: 1 });
		expect(value).toEqual({ count: 1 });
	});

	it('reads and deserializes a stored value', () => {
		localStorage.setItem('settings', JSON.stringify({ theme: 'travel' }));
		const [value] = createPersistentState('settings', { theme: 'light' });
		expect(value).toEqual({ theme: 'travel' });
	});

	it('falls back to the default for corrupt JSON', () => {
		localStorage.setItem('broken', '{not json');
		const [value] = createPersistentState('broken', ['fallback']);
		expect(value).toEqual(['fallback']);
	});

	it('supports custom serializers', () => {
		localStorage.setItem('csv', 'a,b,c');
		const [value] = createPersistentState('csv', [] as string[], String, (raw) => raw.split(','));
		expect(value).toEqual(['a', 'b', 'c']);
	});

	it('writes through the returned save function', () => {
		const [, save] = createPersistentState('filter', 'all');
		save('active');
		expect(localStorage.getItem('filter')).toBe(JSON.stringify('active'));
	});

	it('does not throw when storage rejects a write', () => {
		vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
			throw new Error('quota exceeded');
		});
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const [, save] = createPersistentState('quota', 1);
		expect(() => save(2)).not.toThrow();
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('quota'), expect.any(Error));
	});
});
