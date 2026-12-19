/**
 * SSR latency probe for a running preview/dev server.
 *
 *   bun run preview --port 4180   # in another shell
 *   bun bench/ssr.ts http://localhost:4180/preview http://localhost:4180/changelog
 *
 * Reports median and p95 time-to-last-byte and the HTML payload size. Keep
 * URLs to pages that render without Postgres/OAuth (preview, changelog,
 * privacy-policy); everything else needs the real database.
 */
const urls = process.argv.slice(2);
if (urls.length === 0) {
	console.error('usage: bun bench/ssr.ts <url> [url...]');
	process.exit(1);
}

const REQUESTS = 30;
const WARMUP = 5;

for (const url of urls) {
	const samples: number[] = [];
	let bytes = 0;
	for (let i = 0; i < REQUESTS + WARMUP; i++) {
		const start = performance.now();
		const response = await fetch(url);
		const body = await response.text();
		const elapsed = performance.now() - start;
		if (!response.ok) {
			console.error(`${url}: HTTP ${response.status}`);
			break;
		}
		bytes = body.length;
		if (i >= WARMUP) samples.push(elapsed);
	}
	if (samples.length === 0) continue;
	const sorted = [...samples].sort((a, b) => a - b);
	const median = sorted[Math.floor(sorted.length / 2)];
	const p95 = sorted[Math.floor(sorted.length * 0.95)];
	console.log(
		`${url} median=${median.toFixed(1)}ms p95=${p95.toFixed(1)}ms html=${(bytes / 1024).toFixed(1)}KiB`
	);
}
