<script lang="ts">
	// The harness statically imports every screen, so it is loaded lazily and
	// only in dev - the production route ships none of it.
	import { dev } from '$app/env';
	import { onMount } from 'svelte';
	import type { Component } from 'svelte';

	let Harness = $state<Component | null>(null);

	onMount(async () => {
		if (!dev) return;
		Harness = (await import('#lib/app/PreviewHarness.svelte')).default;
	});
</script>

{#if Harness}
	<Harness />
{/if}
