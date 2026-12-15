import { describe, expect, it } from 'vitest';
import { mapLimit } from './concurrency';

describe('mapLimit', () => {
	it('keeps the input order in the results', async () => {
		const results = await mapLimit([3, 1, 2], 2, async (value) => {
			await new Promise((resolve) => setTimeout(resolve, value));
			return value * 10;
		});
		expect(results).toEqual([30, 10, 20]);
	});

	it('never runs more than `limit` calls at once', async () => {
		let inFlight = 0;
		let peak = 0;
		await mapLimit(
			Array.from({ length: 10 }, (_, i) => i),
			3,
			async () => {
				inFlight++;
				peak = Math.max(peak, inFlight);
				await new Promise((resolve) => setTimeout(resolve, 1));
				inFlight--;
			}
		);
		expect(peak).toBe(3);
	});

	it('handles an empty list and a limit larger than the list', async () => {
		expect(await mapLimit([], 4, async () => 1)).toEqual([]);
		expect(await mapLimit([1, 2], 9, async (value) => value + 1)).toEqual([2, 3]);
	});

	it('propagates a rejection', async () => {
		await expect(
			mapLimit([1, 2, 3], 2, async (value) => {
				if (value === 2) throw new Error('boom');
				return value;
			})
		).rejects.toThrow('boom');
	});
});
