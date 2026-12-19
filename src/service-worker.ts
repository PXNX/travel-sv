/// <reference types="@sveltejs/kit" />
/// <reference lib="webworker" />
// SvelteKit 3: $service-worker was replaced by $app/manifest, $app/env and $app/paths.
import { assets, immutable, prerendered } from '$app/manifest';
import { version } from '$app/env';
import { resolve } from '$app/paths';

const sw = self as unknown as ServiceWorkerGlobalScope;

const CACHE = `cache-${version}`;
const RUNTIME_CACHE = 'runtime-v1';
const TILE_CACHE = 'map-tiles-v1';
const TILE_LRU_CAP = 500;
const RUNTIME_LRU_CAP = 100;

// Precache the shell and static assets, not every route component: route chunks
// (nodes/) are cached on demand after their first visit, so an install no longer
// downloads the whole app up front.
const ASSETS: string[] = [...immutable, ...assets, ...prerendered]
	.map(({ path }) => resolve(path))
	.filter((path) => !path.includes('/nodes/'));
const ASSET_SET = new Set(ASSETS);
const INSTALL_CONCURRENCY = 6;

// Install: precache the app shell so every route is instant and available
// offline. Each entry is cached on its own - one missing file must not block
// the whole update - and the new worker takes over as soon as the cache is
// ready instead of waiting for every old tab to close.
sw.addEventListener('install', (event) => {
	event.waitUntil(
		(async () => {
			const cache = await caches.open(CACHE);
			let next = 0;
			const worker = async () => {
				while (next < ASSETS.length) {
					const path = ASSETS[next++];
					try {
						if (await cache.match(path)) continue;
						const response = await fetch(path, { cache: 'reload' });
						if (response.ok) await cache.put(path, response);
					} catch {
						// Keep going: one unavailable file must not abort the install.
					}
				}
			};
			await Promise.all(Array.from({ length: INSTALL_CONCURRENCY }, worker));
			await sw.skipWaiting();
		})()
	);
});

// Activate: drop the caches of older builds, keep map tiles and runtime data,
// and start controlling open pages immediately.
sw.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			const keys = await caches.keys();
			await Promise.all(
				keys
					.filter((key) => key !== CACHE && key !== RUNTIME_CACHE && key !== TILE_CACHE)
					.map((key) => caches.delete(key))
			);
			await sw.clients.claim();
		})()
	);
});

sw.addEventListener('fetch', (event) => {
	if (event.request.method !== 'GET') return;

	const url = new URL(event.request.url);

	// Map tiles: cache-first with an LRU cap.
	if (isTileRequest(url)) {
		event.respondWith(handleTileRequest(event));
		return;
	}

	// Everything else is same-origin: third-party responses are opaque and not
	// worth caching, so they keep using the browser's HTTP cache.
	if (url.origin !== sw.location.origin) return;

	// App shell assets are precached and versioned: serve them from the cache.
	if (ASSET_SET.has(url.pathname)) {
		event.respondWith(cacheFirst(event));
		return;
	}

	// HTML documents and data: network-first so the latest version wins, with
	// the cache as the offline fallback.
	event.respondWith(networkFirst(event));
});

function isTileRequest(url: URL): boolean {
	return (
		url.hostname.includes('tile.openstreetmap.org') ||
		url.hostname.includes('tiles.') ||
		url.pathname.match(/\/\d+\/\d+\/\d+\.png$/) !== null
	);
}

async function handleTileRequest(event: FetchEvent): Promise<Response> {
	const cache = await caches.open(TILE_CACHE);
	const cached = await cache.match(event.request);
	if (cached) return cached;

	try {
		const response = await fetch(event.request);
		if (response.ok) {
			// Hand the write to the worker's lifetime instead of delaying the tile:
			// waitUntil is called while the event is still active, so it cannot be dropped.
			event.waitUntil(store(cache, event.request, response.clone(), TILE_LRU_CAP));
		}
		return response;
	} catch {
		return new Response('', { status: 408, statusText: 'Offline' });
	}
}

/** Cache a response and keep the cache under its cap, off the response path. */
async function store(
	cache: Cache,
	request: Request,
	response: Response,
	cap: number
): Promise<void> {
	await enforceLru(cache, cap);
	await cache.put(request, response);
}

async function cacheFirst(event: FetchEvent): Promise<Response> {
	const cache = await caches.open(CACHE);
	const cached = await cache.match(event.request);
	return cached ?? fetch(event.request);
}

async function networkFirst(event: FetchEvent): Promise<Response> {
	const cache = await caches.open(RUNTIME_CACHE);
	try {
		const response = await fetch(event.request);
		if (response.ok && response.type === 'basic') {
			// Clone now and finish the write in the background: the page should not
			// wait for the LRU scan and the cache write.
			event.waitUntil(store(cache, event.request, response.clone(), RUNTIME_LRU_CAP));
		}
		return response;
	} catch {
		const cached = await cache.match(event.request);
		if (cached) return cached;
		throw new Error('Offline and no cache available');
	}
}

async function enforceLru(cache: Cache, cap: number): Promise<void> {
	const keys = await cache.keys();
	if (keys.length >= cap) {
		for (const key of keys.slice(0, keys.length - cap + 1)) {
			await cache.delete(key);
		}
	}
}
