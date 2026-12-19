/**
 * A/B performance harness.
 *
 * Record a snapshot of micro-benchmarks and shipped-bundle sizes, then compare
 * two snapshots after a change:
 *
 *   bun bench/ab.ts record before
 *   ... make changes ...
 *   bun bench/ab.ts record after
 *   bun bench/ab.ts compare before after
 *
 * Snapshots land in bench/results/<label>.json (git-ignored: they are
 * machine-specific). Everything here is dependency-free.
 */
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const RESULTS = join(import.meta.dir, 'results');
const OUTPUT = join(ROOT, '.svelte-kit/output');

type Metrics = Record<string, number>;

interface Snapshot {
	label: string;
	date: string;
	commit: string;
	metrics: Metrics;
}

// ---------------------------------------------------------------- micro-bench

function median(values: number[]): number {
	const sorted = [...values].sort((a, b) => a - b);
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/** Median wall time of one call in milliseconds, as the best of several rounds.
 *  The minimum is the least noise-prone estimator: scheduler hiccups and GC only
 *  ever add time. `batch` repeats the call per sample so timer resolution does
 *  not dominate fast functions. */
function bench(fn: () => void, batch = 1, iterations = 200, warmup = 20, rounds = 5): number {
	let best = Infinity;
	for (let round = 0; round < rounds; round++) {
		for (let i = 0; i < warmup; i++) fn();
		const samples: number[] = [];
		for (let i = 0; i < iterations; i++) {
			const start = performance.now();
			for (let j = 0; j < batch; j++) fn();
			samples.push((performance.now() - start) / batch);
		}
		best = Math.min(best, median(samples));
	}
	return best;
}

async function microBenchmarks(): Promise<Metrics> {
	const { computeDerivedArrivalTimes, computeTotalDuration, formatDuration, formatDistance } =
		await import('../src/lib/helpers');
	const { boundsOf, projectPoints, sparklinePath } = await import('../src/lib/maps/geometry');
	const { planSegmentRecompute } = await import('../src/lib/server/segmentPlanning');

	// A realistic upper bound: big journey with many stops and segments.
	const stops = Array.from({ length: 500 }, (_, i) => ({
		id: i + 1,
		name: `Stop ${i}`,
		orderIndex: i,
		stayDurationMinutes: i % 7,
		lat: 52 + i * 0.001,
		lon: 13 + i * 0.001
	}));
	const segments = Array.from({ length: 499 }, (_, i) => ({
		id: `seg-${i}`,
		fromStopId: i + 1,
		toStopId: i + 2,
		travelDurationMinutes: (i % 31) + 1,
		mode: 'train'
	})) as never[];
	const coords = Array.from({ length: 2000 }, (_, i) => ({
		lat: 52 + Math.sin(i / 50) * 0.2,
		lon: 13 + Math.cos(i / 50) * 0.3
	}));
	const start = new Date('2026-01-01T08:00:00Z');

	return {
		'helpers.computeDerivedArrivalTimes': bench(() =>
			computeDerivedArrivalTimes(stops as never, segments, start)
		),
		'helpers.computeTotalDuration': bench(() => computeTotalDuration(stops as never, segments), 50),
		'maps.boundsOf': bench(() => boundsOf(coords), 20),
		'maps.projectPoints': bench(() => projectPoints(coords, 96, 64)),
		'maps.sparklinePath': bench(() => sparklinePath(coords)),
		'segmentPlanning.oneAffected': bench(() =>
			planSegmentRecompute(stops as never, segments as never, [250])
		),
		'segmentPlanning.all': bench(() => planSegmentRecompute(stops as never, segments as never)),
		'helpers.formatDuration': bench(() => {
			for (let i = 0; i < 100; i++) formatDuration((i * 37) % 1000);
		}),
		'helpers.formatDistance': bench(() => {
			for (let i = 0; i < 100; i++) formatDistance((i * 137) % 100000);
		})
	};
}

// -------------------------------------------------------------- bundle sizes

function totalBytes(dir: string, predicate: (file: string) => boolean): number {
	if (!existsSync(dir)) return 0;
	let total = 0;
	for (const entry of readdirSync(dir, { withFileTypes: true, recursive: true })) {
		if (!entry.isFile()) continue;
		const file = join(entry.parentPath ?? dir, entry.name);
		if (predicate(file)) total += statSync(file).size;
	}
	return total;
}

function bundleMetrics(): Metrics {
	const client = join(OUTPUT, 'client');
	const server = join(OUTPUT, 'server');
	const jsFiles = existsSync(client)
		? readdirSync(client, { withFileTypes: true, recursive: true })
				.filter((e) => e.isFile() && e.name.endsWith('.js'))
				.map((e) => statSync(join(e.parentPath ?? client, e.name)).size)
		: [];
	return {
		'bundle.clientJS': jsFiles.reduce((a, b) => a + b, 0),
		'bundle.clientJSchunks': jsFiles.length,
		'bundle.clientJSlargest': jsFiles.length ? Math.max(...jsFiles) : 0,
		'bundle.clientCSS': totalBytes(client, (f) => f.endsWith('.css')),
		'bundle.server': totalBytes(server, (f) => f.endsWith('.js')),
		'bundle.prerendered': totalBytes(join(OUTPUT, 'prerendered'), () => true)
	};
}

// ------------------------------------------------------------------- command

function gitCommit(): string {
	try {
		return execSync('git rev-parse --short HEAD', { cwd: ROOT }).toString().trim();
	} catch {
		return 'unknown';
	}
}

async function record(label: string): Promise<void> {
	const metrics: Metrics = { ...(await microBenchmarks()), ...bundleMetrics() };
	const snapshot: Snapshot = {
		label,
		date: new Date().toISOString(),
		commit: gitCommit(),
		metrics
	};
	mkdirSync(RESULTS, { recursive: true });
	const file = join(RESULTS, `${label}.json`);
	writeFileSync(file, JSON.stringify(snapshot, null, 2) + '\n');
	console.log(`recorded ${relative(ROOT, file)} (commit ${snapshot.commit})`);
	for (const [name, value] of Object.entries(metrics)) {
		console.log(`  ${name.padEnd(36)} ${formatValue(name, value)}`);
	}
}

function formatValue(name: string, value: number): string {
	if (name.startsWith('bundle.') && !name.endsWith('chunks') && !name.endsWith('largest')) {
		return `${(value / 1024).toFixed(1)} KiB`;
	}
	if (name.startsWith('bundle.clientJSlargest')) return `${(value / 1024).toFixed(1)} KiB`;
	if (name.startsWith('bundle.')) return String(value);
	return `${(value * 1000).toFixed(2)} µs/op`;
}

function compare(aLabel: string, bLabel: string): void {
	const a = JSON.parse(readFileSync(join(RESULTS, `${aLabel}.json`), 'utf8')) as Snapshot;
	const b = JSON.parse(readFileSync(join(RESULTS, `${bLabel}.json`), 'utf8')) as Snapshot;
	const names = [...new Set([...Object.keys(a.metrics), ...Object.keys(b.metrics)])];

	console.log(`${a.label} (${a.commit}) -> ${b.label} (${b.commit})\n`);
	console.log(
		`${'metric'.padEnd(36)} ${'A'.padStart(12)} ${'B'.padStart(12)} ${'delta'.padStart(10)}`
	);
	const rows: [string, number, number, number][] = [];
	for (const name of names) {
		const av = a.metrics[name];
		const bv = b.metrics[name];
		if (av === undefined || bv === undefined || av === 0) continue;
		rows.push([name, av, bv, ((bv - av) / av) * 100]);
	}
	rows.sort((x, y) => Math.abs(y[3]) - Math.abs(x[3]));
	for (const [name, av, bv, pct] of rows) {
		const delta = `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
		const mark = pct < -2 ? ' faster/smaller' : pct > 2 ? ' SLOWER/BIGGER' : '';
		console.log(
			`${name.padEnd(36)} ${formatValue(name, av).padStart(12)} ${formatValue(name, bv).padStart(12)} ${delta.padStart(10)}${mark}`
		);
	}
}

const [command, ...args] = process.argv.slice(2);
if (command === 'record' && args[0]) {
	await record(args[0]);
} else if (command === 'compare' && args[0] && args[1]) {
	compare(args[0], args[1]);
} else {
	console.error('usage: bun bench/ab.ts record <label> | compare <before> <after>');
	process.exit(1);
}
