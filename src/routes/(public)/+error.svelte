<script lang="ts">
	// Public errors (login, shared links) get the same paper sheet without the app shell.
	import ErrorPanel from '#lib/app/ErrorPanel.svelte';
	import type { AppError } from '#lib/types';

	let { error }: { error: AppError } = $props();
</script>

<svelte:head><title>Error {error.status} — Travel Planner</title></svelte:head>

<main class="travel-page grid min-h-screen place-items-center p-5">
	<ErrorPanel status={error.status} {error} compact />
</main>
