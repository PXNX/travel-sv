<script lang="ts">
	// A quiet overview of every planned route. Planning stays on the home page;
	// this is just the "see them all at once" tab.
	import { Map, TileLayer, Polyline, CircleMarker } from 'sveaflet';
	import type { Map as LeafletMap } from 'leaflet';
	import { browser } from '$app/env';
	import type { JourneyWithDerived } from '#lib/types';

	interface Props {
		journeys: JourneyWithDerived[];
		onopen?: (id: number) => void;
	}

	let { journeys, onopen }: Props = $props();
	let mapInstance: LeafletMap | undefined = $state();
	let activeId = $state<number | null>(null);

	const tileUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

	const LINES = ['#1b2b3a', '#a24e2c', '#2e5ea8', '#2f7d58', '#b23b2e', '#c98a1f'];

	const routes = $derived(
		journeys
			.filter((j) => (j.stopCoords?.length ?? 0) > 0)
			.map((j, i) => {
				const color = LINES[i % LINES.length];
				const coords = j.stopCoords!.map((c) => [c.lat, c.lon] as [number, number]);
				// Stable option objects per route: rebuilding them on every hover makes
				// sveaflet diff every key of every layer for no change.
				return {
					journey: j,
					color,
					coords,
					first: coords[0],
					baseOptions: { color, weight: 4, opacity: 0.75, lineCap: 'round', lineJoin: 'round' },
					activeOptions: { color, weight: 6, opacity: 1, lineCap: 'round', lineJoin: 'round' },
					markerOptions: {
						radius: 7,
						color: '#fffdf7',
						fillColor: color,
						fillOpacity: 1,
						weight: 2
					}
				} as const;
			})
	);

	const bounds = $derived.by((): [[number, number], [number, number]] | null => {
		// One pass over every coordinate. Spreading the lists into Math.min/max would
		// allocate two arrays per recompute and overflow the stack on long routes.
		let minLat = Infinity;
		let maxLat = -Infinity;
		let minLon = Infinity;
		let maxLon = -Infinity;
		for (const route of routes) {
			for (const { lat, lon } of route.journey.stopCoords!) {
				if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
				if (lat < minLat) minLat = lat;
				if (lat > maxLat) maxLat = lat;
				if (lon < minLon) minLon = lon;
				if (lon > maxLon) maxLon = lon;
			}
		}
		if (!Number.isFinite(minLat) || !Number.isFinite(minLon)) return null;
		return [
			[minLat, minLon],
			[maxLat, maxLon]
		];
	});

	const mapOptions = $derived({
		center: bounds
			? ([(bounds[0][0] + bounds[1][0]) / 2, (bounds[0][1] + bounds[1][1]) / 2] as [number, number])
			: ([50.9, 10.3] as [number, number]),
		zoom: 6,
		minZoom: 2,
		maxZoom: 19,
		zoomControl: true,
		attributionControl: true
	});

	$effect(() => {
		if (!browser || !mapInstance || !bounds) return;
		mapInstance.fitBounds(bounds, { padding: [40, 40] });
	});
</script>

{#if browser && routes.length > 0}
	<div class="flex flex-col lg:flex-row">
		<div class="h-[60vh] min-h-80 w-full flex-1 lg:h-[calc(100dvh-15rem)]">
			<Map options={mapOptions} bind:instance={mapInstance}>
				<TileLayer url={tileUrl} options={{ maxZoom: 19 }} />

				{#each routes as route (route.journey.id)}
					{#if route.coords.length > 1}
						<Polyline
							latLngs={route.coords}
							options={activeId === route.journey.id ? route.activeOptions : route.baseOptions}
						/>
					{/if}
					{#if route.first}
						<CircleMarker
							latLng={[route.first[0], route.first[1]]}
							options={route.markerOptions}
							onclick={() => {
								activeId = route.journey.id;
								onopen?.(route.journey.id);
							}}
						/>
					{/if}
				{/each}
			</Map>
		</div>

		<!-- A keyboard-accessible route list; the map markers alone are pointer-only. -->
		<ul
			class="menu w-full gap-0.5 border-t border-[#1b2b3a]/15 bg-[#fffdf7] p-2 lg:w-72 lg:border-t-0 lg:border-l"
			aria-label="Routes on the map"
		>
			{#each routes as route (route.journey.id)}
				<li>
					<button
						class="gap-2 text-left {activeId === route.journey.id ? 'menu-active' : ''}"
						onclick={() => {
							activeId = route.journey.id;
							onopen?.(route.journey.id);
						}}
						onmouseenter={() => (activeId = route.journey.id)}
						onmouseleave={() => (activeId = null)}
					>
						<span
							class="h-3 w-3 shrink-0 rounded-full border border-white"
							style="background: {route.color}"
						></span>
						<span class="min-w-0 flex-1 truncate text-xs">{route.journey.title}</span>
						<span class="text-[10px] opacity-50">{route.journey.stopCount}</span>
					</button>
				</li>
			{/each}
		</ul>
	</div>
{:else if browser}
	<div
		class="flex h-64 items-center justify-center border border-dashed border-[#1b2b3a]/25 bg-[#fffdf7]/60 text-sm text-[#1b2b3a]/50"
	>
		No routes to show yet — plan a journey first.
	</div>
{/if}
