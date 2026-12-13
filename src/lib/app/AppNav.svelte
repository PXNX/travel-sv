<script lang="ts">
	// Travel Planner shell: a compact top bar with a menu on phones, a left rail
	// on desktop that widens into a labelled sidebar on large screens.
	import { page } from '$app/state';
	import IconTrain from '~icons/material-symbols/train-outline-rounded';
	import IconRoute from '~icons/material-symbols/route-rounded';
	import IconCheckCircle from '~icons/material-symbols/check-circle-rounded';
	import IconNewspaper from '~icons/material-symbols/newspaper-rounded';
	import IconSettings from '~icons/material-symbols/settings-rounded';
	import IconMenu from '~icons/material-symbols/menu-rounded';
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();

	const tabs = [
		{ href: '/', label: 'Plan', icon: IconTrain },
		{ href: '/journeys/map', label: 'Routes', icon: IconRoute },
		{ href: '/journeys/completed', label: 'Done', icon: IconCheckCircle },
		{ href: '/changelog', label: 'News', icon: IconNewspaper },
		{ href: '/settings', label: 'Settings', icon: IconSettings }
	];

	function isActive(href: string, pathname: string): boolean {
		if (href === '/') {
			return pathname === '/' || pathname === '/journeys/new' || /^\/journeys\/\d+/.test(pathname);
		}
		return pathname.startsWith(href);
	}

	const active = $derived((href: string) => isActive(href, page.url.pathname));
</script>

<div class="min-h-dvh lg:pl-20 xl:pl-56">
	<!-- mobile top bar -->
	<header
		class="border-base-content/20 bg-base-100/95 sticky top-0 z-30 flex items-center gap-2 border-b px-3 py-2 backdrop-blur lg:hidden"
	>
		<a href="/" class="flex min-w-0 items-center gap-2" aria-label="Travel Planner home">
			<span
				class="border-primary bg-accent flex h-8 w-8 shrink-0 items-center justify-center border-2 text-white"
			>
				<IconTrain class="h-4 w-4" />
			</span>
			<span class="font-display truncate text-base leading-none tracking-[-0.025em]">
				Travel Planner
			</span>
		</a>

		<details class="dropdown dropdown-end ml-auto">
			<summary class="btn btn-ghost btn-sm btn-square" aria-label="Open navigation">
				<IconMenu class="h-5 w-5" />
			</summary>
			<ul class="menu dropdown-content rounded-box bg-base-100 z-50 mt-2 w-52 p-2 shadow-lg">
				{#each tabs as tab (tab.href)}
					{@const Icon = tab.icon}
					<li>
						<a
							href={tab.href}
							aria-current={active(tab.href) ? 'page' : undefined}
							class={active(tab.href) ? 'menu-active' : ''}
						>
							<Icon class="h-4 w-4" />
							{tab.label}
						</a>
					</li>
				{/each}
			</ul>
		</details>
	</header>

	<!-- desktop rail / sidebar -->
	<aside
		class="border-base-content/20 bg-base-100/95 fixed inset-y-0 left-0 z-30 hidden w-20 flex-col border-r backdrop-blur lg:flex xl:w-56"
	>
		<a
			href="/"
			class="mx-auto mt-5 mb-4 flex items-center gap-2 xl:mx-4 xl:justify-start"
			aria-label="Travel Planner home"
		>
			<span
				class="border-primary bg-accent font-display flex h-11 w-11 shrink-0 items-center justify-center border-2 text-lg text-white"
			>
				<IconTrain class="h-6 w-6" />
			</span>
			<span class="hidden min-w-0 xl:block">
				<span class="font-display text-primary block truncate text-lg leading-tight">
					Travel Planner
				</span>
				<span class="paper-eyebrow block text-[9px]">Plan · Routes · Done</span>
			</span>
		</a>

		<nav class="flex-1 px-2" aria-label="Main navigation">
			<ul class="menu menu-lg w-full gap-1">
				{#each tabs as tab (tab.href)}
					{@const Icon = tab.icon}
					<li>
						<a
							href={tab.href}
							aria-current={active(tab.href) ? 'page' : undefined}
							class="gap-3 {active(tab.href)
								? 'menu-active'
								: 'text-base-content/55 hover:text-secondary'}"
							title={tab.label}
						>
							<Icon class="h-5 w-5 shrink-0 {active(tab.href) ? 'animate-soft-pop' : ''}" />
							<span class="hidden text-xs font-bold tracking-wide uppercase xl:inline">
								{tab.label}
							</span>
						</a>
					</li>
				{/each}
			</ul>
		</nav>

		<div class="border-base-content/10 border-t px-4 py-4">
			<span
				class="paper-eyebrow hidden rotate-180 text-[8px] xl:block"
				style="writing-mode: vertical-rl">Travel Planner</span
			>
			<span class="paper-eyebrow text-[8px] xl:hidden">TP</span>
		</div>
	</aside>

	{@render children()}
</div>
