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

const ASSETS: string[] = [...immutable, ...assets, ...prerendered].map(({ path }) => resolve(path));
const ASSET_SET = new Set(ASSETS);

// Install: precache the app shell so every route is instant and available
// offline. Each entry is cached on its own - one missing file must not block
// the whole update - and the new worker takes over as soon as the cache is
// ready instead of waiting for every old tab to close.
sw.addEventListener('install', (event) => {
	event.waitUntil(
		(async () => {
			const cache = await caches.open(CACHE);
			await Promise.allSettled(
				ASSETS.map(async (path) => {
					if (await cache.match(path)) return;
					const response = await fetch(path, { cache: 'reload' });
					if (response.ok) await cache.put(path, response);
				})
			);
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
		event.respondWith(handleTileRequest(event.request));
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

async function handleTileRequest(request: Request): Promise<Response> {
	const cache = await caches.open(TILE_CACHE);
	const cached = await cache.match(request);
	if (cached) return cached;

	try {
		const response = await fetch(request);
		if (response.ok) {
			await enforceLru(cache, TILE_LRU_CAP);
			await cache.put(request, response.clone());
		}
		return response;
	} catch {
		return new Response('', { status: 408, statusText: 'Offline' });
	}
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
			// Await the write: a floating promise (or waitUntil after an await)
			// can be dropped when the worker goes idle, losing the cache entry.
			await enforceLru(cache, RUNTIME_LRU_CAP);
			await cache.put(event.request, response.clone());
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
