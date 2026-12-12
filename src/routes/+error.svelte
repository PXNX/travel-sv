<script lang="ts">
	// Global fallback for errors outside the route groups.
	import ErrorPanel from '#lib/app/ErrorPanel.svelte';
	import type { AppError } from '#lib/types';

	let { error }: { error: AppError } = $props();
</script>

<svelte:head><title>Error {error.status} — Travel Planner</title></svelte:head>

<main class="travel-page grid min-h-screen place-items-center p-5">
	<ErrorPanel status={error.status} {error} />
</main>
