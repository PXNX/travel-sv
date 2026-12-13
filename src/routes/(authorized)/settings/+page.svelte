<script lang="ts">
	import type { PageData } from './$types';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import IconAccount from '~icons/material-symbols/account-circle-outline-rounded';
	import IconNewspaper from '~icons/material-symbols/newspaper-rounded';
	import IconShield from '~icons/material-symbols/shield-outline-rounded';
	import IconLogout from '~icons/material-symbols/logout-rounded';
	import IconChevronRight from '~icons/material-symbols/chevron-right-rounded';

	let { data }: { data: PageData } = $props();

	const initial = $derived(data.user.name.trim().charAt(0).toUpperCase() || '?');
</script>

<svelte:head><title>Settings — Travel Planner</title></svelte:head>

<PageHeader title="Settings" subtitle="Account and app" backHref="/" />

<main id="main" tabindex="-1" class="travel-page pb-8">
	<div class="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
		<section class="card paper-sheet" aria-labelledby="account-title">
			<div class="card-body gap-4">
				<h2 id="account-title" class="card-title paper-eyebrow">Account</h2>
				<div class="flex min-w-0 items-center gap-3">
					<span
						class="border-base-content/20 bg-base-200 font-display text-secondary flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-lg"
						aria-hidden="true">{initial}</span
					>
					<div class="min-w-0">
						<p class="text-base-content truncate font-semibold">{data.user.name}</p>
						<p class="text-base-content/60 truncate text-xs">{data.user.email}</p>
					</div>
				</div>
				<form method="POST" action="/auth/logout" class="card-actions justify-end">
					<button class="btn btn-outline btn-sm gap-1.5" type="submit">
						<IconLogout class="h-4 w-4" /> Sign out
					</button>
				</form>
			</div>
		</section>

		<section class="card paper-sheet" aria-labelledby="app-title">
			<div class="card-body gap-2">
				<h2 id="app-title" class="card-title paper-eyebrow">App</h2>
				<ul class="menu w-full">
					<li>
						<a href="/changelog" class="gap-3">
							<IconNewspaper class="text-secondary h-5 w-5" />
							<span class="flex-1">Changelog</span>
							<span class="text-base-content/50 text-[11px]">What’s new</span>
							<IconChevronRight class="text-base-content/30 h-4 w-4" />
						</a>
					</li>
					<li>
						<a href="/privacy-policy" class="gap-3">
							<IconShield class="text-secondary h-5 w-5" />
							<span class="flex-1">Privacy policy</span>
							<IconChevronRight class="text-base-content/30 h-4 w-4" />
						</a>
					</li>
				</ul>
			</div>
		</section>

		<p class="text-base-content/40 flex items-center justify-center gap-1.5 pt-2 text-[11px]">
			<IconAccount class="h-3.5 w-3.5" />
			Travel Planner · all journeys stay in your account
		</p>
	</div>
</main>
