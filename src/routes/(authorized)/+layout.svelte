<script lang="ts">
	import AppNav from '#lib/app/AppNav.svelte';
	import OfflineBanner from '#lib/app/OfflineBanner.svelte';

	let { children } = $props();
</script>

<a
	href="#main"
	class="focus:bg-base-100 focus:text-base-content sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:px-4 focus:py-2 focus:shadow-lg"
>
	Skip to content
</a>

<OfflineBanner />

<AppNav>
	{@render children()}
</AppNav>
