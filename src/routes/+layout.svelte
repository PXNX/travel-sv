<script lang="ts">
	import '../app.css';
	import { onNavigate } from '$app/navigation';
	import { onMount } from 'svelte';
	import InstallHint from '#lib/app/InstallHint.svelte';

	let { children } = $props();

	// Same PWA approach as mn-sv: own service worker + static manifest, no plugin.
	onMount(() => {
		if (import.meta.env.PROD && 'serviceWorker' in navigator) {
			navigator.serviceWorker.register('/service-worker.js').catch(() => {});
		}
	});

	onNavigate((navigation) => {
		if (!document.startViewTransition) return;
		// Respect reduced motion; the transition also holds the old page until data arrives.
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});
</script>

{@render children()}

<InstallHint />
