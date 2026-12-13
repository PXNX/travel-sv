<script lang="ts">
	import { Map, TileLayer, ControlLayers, Polyline, CircleMarker, Marker, DivIcon } from 'sveaflet';
	import type { Map as LeafletMap } from 'leaflet';
	import { browser } from '$app/env';
	import type { Stop, Segment } from '#lib/types';
	import { transitColor } from '#lib/ui';
	import IconArrowBack from '~icons/material-symbols/arrow-back-rounded';
	import IconPin from '~icons/material-symbols/location-on-outline-rounded';
	import IconClose from '~icons/material-symbols/close-rounded';

	interface Props {
		stops: Stop[];
		segments: Segment[];
		onback?: () => void;
		onupdatestop?: (update: Partial<Stop> & { id: number }) => void;
	}

	let { stops, segments, onback, onupdatestop }: Props = $props();

	let mapInstance: LeafletMap | undefined = $state();
	let selectedStop = $state<Stop | null>(null);
	let editStayH = $state(0);
	let editStayM = $state(0);
	let editNotes = $state('');

	const sortedStops = $derived([...stops].sort((a, b) => a.orderIndex - b.orderIndex));

	const modeColors: Record<string, string> = {
		walk: '#22c55e',
		transit: '#3b82f6',
		drive: '#f59e0b',
		walking: '#94a3b8'
	};

	interface PolylineData {
		coords: [number, number][];
		color: string;
		weight: number;
		opacity: number;
		dashArray?: string;
	}

	const renderData = $derived.by(() => {
		const polylines: PolylineData[] = [];
		const transferMarkers: [number, number][] = [];
		const allBounds: [number, number][] = [];
		// `Map` is the sveaflet component here, so the JS collection needs its global.
		const segmentByPair = new globalThis.Map<string, Segment>();
		for (const segment of segments) {
			segmentByPair.set(`${segment.fromStopId}:${segment.toStopId}`, segment);
		}

		for (let i = 0; i < sortedStops.length - 1; i++) {
			const from = sortedStops[i];
			const to = sortedStops[i + 1];
			const seg = segmentByPair.get(`${from.id}:${to.id}`);
			if (!seg) continue;

			if (seg.mode === 'walk' && seg.walkGeometry?.length) {
				pushPolyline(polylines, seg.walkGeometry, modeColors.walk, false, allBounds);
			} else if (seg.mode === 'drive' && seg.driveGeometry?.length) {
				pushPolyline(polylines, seg.driveGeometry, modeColors.drive, false, allBounds);
			} else if (seg.mode === 'transit' && seg.transitGeometry?.length) {
				for (const geoLeg of seg.transitGeometry) {
					if (geoLeg.mode === 'walking') {
						pushPolyline(polylines, geoLeg.coords, modeColors.walking, true, allBounds);
					} else {
						pushPolyline(polylines, geoLeg.coords, transitColor(geoLeg.product), false, allBounds);
					}
				}
				const transportGeo = seg.transitGeometry.filter((g) => g.mode === 'transport');
				for (let t = 0; t < transportGeo.length - 1; t++) {
					const endCoords = transportGeo[t].coords;
					const pt = endCoords[endCoords.length - 1];
					if (pt) transferMarkers.push(pt);
				}
			} else if (seg.mode !== 'transit') {
				const coords: [number, number][] = [
					[from.lat, from.lon],
					[to.lat, to.lon]
				];
				pushPolyline(polylines, coords, modeColors[seg.mode] ?? modeColors.walk, true, allBounds);
			}
		}

		for (const stop of sortedStops) {
			allBounds.push([stop.lat, stop.lon]);
		}

		return { polylines, transferMarkers, allBounds };
	});

	function pushPolyline(
		polylines: PolylineData[],
		coords: [number, number][],
		color: string,
		dashed: boolean,
		allBounds: [number, number][]
	) {
		if (coords.length < 2) return;
		polylines.push({
			coords,
			color,
			weight: dashed ? 3 : 5,
			opacity: dashed ? 0.5 : 0.85,
			dashArray: dashed ? '6, 8' : undefined
		});
		for (const c of coords) allBounds.push(c);
	}

	const center = $derived.by((): [number, number] => {
		if (sortedStops.length > 0) return [sortedStops[0].lat, sortedStops[0].lon];
		return [50, 8];
	});

	const mapOptions = $derived({
		center,
		zoom: 13,
		minZoom: 1,
		maxZoom: 19,
		zoomControl: false
	});

	$effect(() => {
		if (!browser || !mapInstance || renderData.allBounds.length < 2) return;
		mapInstance.fitBounds(toBounds(renderData.allBounds), { padding: [50, 50] });
	});

	function toBounds(pts: [number, number][]): [[number, number], [number, number]] {
		let minLat = Infinity,
			maxLat = -Infinity,
			minLng = Infinity,
			maxLng = -Infinity;
		for (const [lat, lng] of pts) {
			if (lat < minLat) minLat = lat;
			if (lat > maxLat) maxLat = lat;
			if (lng < minLng) minLng = lng;
			if (lng > maxLng) maxLng = lng;
		}
		return [
			[minLat, minLng],
			[maxLat, maxLng]
		];
	}

	function openStopSheet(stop: Stop) {
		selectedStop = stop;
		editStayH = Math.floor((stop.stayDurationMinutes ?? 0) / 60);
		editStayM = (stop.stayDurationMinutes ?? 0) % 60;
		editNotes = stop.notes ?? '';
	}

	function closeSheet() {
		selectedStop = null;
	}

	function saveStopChanges() {
		if (!selectedStop || !onupdatestop) return;
		onupdatestop({
			id: selectedStop.id,
			stayDurationMinutes: editStayH * 60 + editStayM,
			notes: editNotes
		});
		closeSheet();
	}
</script>

{#if browser}
	<div class="relative h-[100dvh] w-full">
		<div
			class="absolute right-4 bottom-5 z-[1000] flex flex-col overflow-hidden rounded-lg border border-[#172a45]/25 bg-[#fffdf7] shadow-lg"
		>
			<button
				class="btn btn-ghost btn-sm rounded-none border-b border-[#172a45]/15 text-xl"
				aria-label="Zoom in"
				onclick={() => mapInstance?.zoomIn()}>+</button
			>
			<button
				class="btn btn-ghost btn-sm rounded-none text-xl"
				aria-label="Zoom out"
				onclick={() => mapInstance?.zoomOut()}>−</button
			>
		</div>
		<div class="absolute top-4 left-4 z-[1000]">
			<button class="btn btn-sm bg-base-100 gap-1 shadow-md" onclick={onback}>
				<IconArrowBack class="h-4 w-4" />
				List
			</button>
		</div>

		<div class="h-full w-full">
			<Map options={mapOptions} bind:instance={mapInstance}>
				<ControlLayers options={{ position: 'topright', collapsed: true }}>
					<TileLayer
						url={'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'}
						name="Map"
						layerType="base"
						checked
						options={{ attribution: '&copy; OSM', maxZoom: 19 }}
					/>
					<TileLayer
						url={'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'}
						name="Satellite"
						layerType="base"
						options={{ attribution: '&copy; Esri', maxZoom: 19 }}
					/>
					<TileLayer
						url={'https://{s}.tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png'}
						name="Rail & metro"
						layerType="base"
						options={{
							attribution: '&copy; OpenRailwayMap contributors, &copy; OpenStreetMap contributors',
							maxZoom: 19
						}}
					/>
					<TileLayer
						url={'https://tile.memomaps.de/tilegen/{z}/{x}/{y}.png'}
						name="Public transit"
						layerType="base"
						options={{
							attribution:
								'&copy; ÖPNVKarte/OpenPtMap contributors, &copy; OpenStreetMap contributors',
							maxZoom: 18
						}}
					/>
				</ControlLayers>

				{#each renderData.polylines as poly, idx (idx)}
					<Polyline
						latLngs={poly.coords}
						options={{
							color: poly.color,
							weight: poly.weight,
							opacity: poly.opacity,
							dashArray: poly.dashArray,
							lineCap: 'round',
							lineJoin: 'round'
						}}
					/>
				{/each}

				{#each renderData.transferMarkers as pt, idx (idx)}
					<CircleMarker
						latLng={pt}
						options={{
							radius: 6,
							color: '#fff',
							fillColor: '#f97316',
							fillOpacity: 1,
							weight: 2
						}}
					/>
				{/each}

				{#each sortedStops as stop, i (stop.id)}
					<Marker latLng={[stop.lat, stop.lon]} onclick={() => openStopSheet(stop)}>
						<DivIcon options={{ className: '', iconSize: [32, 32], iconAnchor: [16, 16] }}>
							<div
								style="background:#6366f1;color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:14px;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,.3)"
							>
								{i + 1}
							</div>
						</DivIcon>
					</Marker>
				{/each}
			</Map>
		</div>

		{#if selectedStop}
			<div class="animate-slide-up absolute right-0 bottom-0 left-0 z-[1000]">
				<div class="bg-base-100 mx-auto max-w-lg rounded-t-2xl p-4 shadow-2xl">
					<div class="mb-3 flex items-center justify-between">
						<h3 class="text-base font-bold">{selectedStop.name}</h3>
						<button class="btn btn-ghost btn-xs btn-circle" onclick={closeSheet}>
							<IconClose class="h-4 w-4" />
						</button>
					</div>
					<div class="text-base-content/50 mb-3 flex items-center gap-1 text-xs">
						<IconPin class="h-3.5 w-3.5" />
						{selectedStop.lat.toFixed(4)}, {selectedStop.lon.toFixed(4)}
					</div>
					<div class="mb-3 flex items-center gap-2">
						<span class="w-12 text-sm font-medium">Stay:</span>
						<input
							type="number"
							class="input input-bordered input-sm w-16"
							bind:value={editStayH}
							min="0"
							max="72"
						/>
						<span class="text-xs">h</span>
						<input
							type="number"
							class="input input-bordered input-sm w-16"
							bind:value={editStayM}
							min="0"
							max="59"
							step="5"
						/>
						<span class="text-xs">m</span>
					</div>
					<textarea
						class="textarea textarea-bordered textarea-sm mb-3 w-full"
						placeholder="Notes…"
						bind:value={editNotes}
						rows="2"></textarea>
					{#if onupdatestop}
						<div class="flex justify-end gap-2">
							<button class="btn btn-ghost btn-sm" onclick={closeSheet}>Cancel</button>
							<button class="btn btn-primary btn-sm" onclick={saveStopChanges}>Save</button>
						</div>
					{/if}
				</div>
			</div>
		{/if}
	</div>
{/if}
