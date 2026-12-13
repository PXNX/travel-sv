<script lang="ts">
	// Errors inside the signed-in app keep the navigation shell and paper styling.
	import ErrorPanel from '#lib/app/ErrorPanel.svelte';
	import type { AppError } from '#lib/types';

	let { error }: { error: AppError } = $props();
</script>

<svelte:head><title>Error {error.status} — Travel Planner</title></svelte:head>

<main
	id="main"
	tabindex="-1"
	class="travel-page flex min-h-[calc(100dvh-4rem)] items-center justify-center p-5 lg:p-8"
>
	<ErrorPanel status={error.status} {error} />
</main>
