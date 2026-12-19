<script lang="ts">
	import AppNav from '#lib/app/AppNav.svelte';
	import OfflineBanner from '#lib/app/OfflineBanner.svelte';
	import type { LayoutData } from './$types';

	let { children, data }: { children: import('svelte').Snippet; data: LayoutData } = $props();
</script>

<a
	href="#main"
	class="focus:bg-base-100 focus:text-base-content sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:px-4 focus:py-2 focus:shadow-lg"
>
	Skip to content
</a>

<OfflineBanner />

<AppNav isAdmin={data.user?.isAdmin ?? false}>
	{@render children()}
</AppNav>
