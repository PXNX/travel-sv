/**
 * Run `fn` for every item with at most `limit` calls in flight.
 *
 * Results keep the order of `items`, and the first rejection rejects the whole
 * run (like `Promise.all`). Used for segment recomputation: each segment makes
 * several slow upstream requests, but the public routing and transit services
 * should not receive the whole journey at once.
 */
export async function mapLimit<T, R>(
	items: readonly T[],
	limit: number,
	fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
	if (items.length === 0) return [];
	const workers = Math.max(1, Math.min(Math.floor(limit) || 1, items.length));
	const results = new Array<R>(items.length);
	let next = 0;

	async function worker(): Promise<void> {
		while (next < items.length) {
			const index = next++;
			results[index] = await fn(items[index], index);
		}
	}

	await Promise.all(Array.from({ length: workers }, () => worker()));
	return results;
}
