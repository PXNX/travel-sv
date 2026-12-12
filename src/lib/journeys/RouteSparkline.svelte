<script lang="ts">
	// A cheap, static route sketch for list cards. Unlike MiniMap it does not
	// mount Leaflet, fetch tiles or keep a map instance per journey.
	import { projectPoints } from '#lib/maps/geometry';
	import type { LatLon } from '#lib/maps/geometry';

	interface Props {
		coords: LatLon[];
		class?: string;
	}

	let { coords, class: klass = '' }: Props = $props();

	const WIDTH = 96;
	const HEIGHT = 64;
	const points = $derived(projectPoints(coords, WIDTH, HEIGHT, 8));
	const path = $derived(
		points.map(({ x, y }, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
	);
	const start = $derived(points[0]);
	const end = $derived(points[points.length - 1]);
</script>

<div
	class="flex h-full w-full items-center justify-center bg-[#e7ddca] {klass}"
	aria-hidden="true"
	data-testid="route-sparkline"
>
	<svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} class="h-full w-full" preserveAspectRatio="xMidYMid meet">
		{#if path}
			<path
				d={path}
				fill="none"
				stroke="#172a45"
				stroke-opacity="0.28"
				stroke-width="1.5"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
			{#if start}
				<circle cx={start.x} cy={start.y} r="2.6" fill="#172a45" />
			{/if}
			{#if end}
				<circle cx={end.x} cy={end.y} r="2.6" fill="#e6a527" />
			{/if}
		{:else}
			<path d="M20 44 L48 28 L76 36" fill="none" stroke="#172a45" stroke-opacity="0.15" />
		{/if}
	</svg>
</div>
