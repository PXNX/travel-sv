<script lang="ts">
	import AppNav from '#lib/app/AppNav.svelte';
	import OfflineBanner from '#lib/app/OfflineBanner.svelte';

	let { children } = $props();
</script>

<OfflineBanner />

<AppNav>
	{@render children()}
</AppNav>
