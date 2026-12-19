<script lang="ts">
	// Travel Planner home: plan a trip first, then pick up saved journeys.
	import type { PageData } from './$types';
	import type { JourneyWithDerived } from '#lib/types';
	import { cacheJourneyList, getCachedJourneyList } from '#lib/offline/local';
	import { formatDuration } from '#lib/helpers';
	import JourneyPlanner from '#lib/journeys/JourneyPlanner.svelte';
	import JourneyCard from '#lib/journeys/JourneyCard.svelte';
	import { Button, EmptyState, StatTile } from '#lib/ui';
	import { enhance } from '$app/forms';
	import { fromAction } from 'svelte/attachments';
	import { onMount, untrack } from 'svelte';
	import IconAdd from '~icons/material-symbols/add-rounded';
	import IconMap from '~icons/material-symbols/map-outline-rounded';
	import IconAutoAwesome from '~icons/material-symbols/auto-awesome-rounded';
	import IconCheckCircle from '~icons/material-symbols/check-circle-rounded';
	import IconRoute from '~icons/material-symbols/route-rounded';
	import IconNewspaper from '~icons/material-symbols/newspaper-rounded';
	import IconSettings from '~icons/material-symbols/settings-rounded';
	import IconSearch from '~icons/material-symbols/search-rounded';
	import IconSort from '~icons/material-symbols/sort-outline-rounded';
	import IconClose from '~icons/material-symbols/close-rounded';
	import IconHistory from '~icons/material-symbols/history-rounded';
	import IconPin from '~icons/material-symbols/location-on-rounded';
	import IconClock from '~icons/material-symbols/schedule-rounded';

	let { data }: { data: PageData } = $props();

	let journeys = $state.raw<JourneyWithDerived[]>(
		untrack(() => data.journeys as JourneyWithDerived[])
	);
	let isCreating = $state(false);
	let searchInput: HTMLInputElement | undefined = $state();

	function handleKeydown(event: KeyboardEvent) {
		const target = event.target as HTMLElement | null;
		if (
			event.key === '/' &&
			!(target instanceof HTMLInputElement) &&
			!(target instanceof HTMLTextAreaElement)
		) {
			event.preventDefault();
			searchInput?.focus();
		}
	}
	let mounted = $state(false);
	let search = $state('');
	type SortKey = 'recent' | 'name' | 'duration';
	let sort = $state<SortKey>('recent');
	type View = 'list' | 'grid';
	let view = $state<View>('list');

	const sortOptions: { value: SortKey; label: string }[] = [
		{ value: 'recent', label: 'Recent' },
		{ value: 'name', label: 'Name' },
		{ value: 'duration', label: 'Duration' }
	];
	const viewOptions: { value: View; label: string }[] = [
		{ value: 'list', label: 'List' },
		{ value: 'grid', label: 'Grid' }
	];

	onMount(async () => {
		mounted = true;
		if (data.user?.id) {
			const cached = (await getCachedJourneyList(data.user.id)) as JourneyWithDerived[] | null;
			if (cached && journeys.length === 0) journeys = cached;
			// Only rewrite the offline copy when it actually differs from what the
			// server just sent - the write re-serializes the whole list otherwise.
			const newest = (list: JourneyWithDerived[]) =>
				list.reduce((max, j) => Math.max(max, new Date(j.updatedAt).getTime()), 0);
			if (
				!cached ||
				cached.length !== data.journeys.length ||
				newest(cached) !== newest(data.journeys)
			) {
				void cacheJourneyList(data.user.id, data.journeys);
			}
		}
	});

	const totalStops = $derived(journeys.reduce((sum, j) => sum + j.stopCount, 0));
	const totalDuration = $derived(journeys.reduce((sum, j) => sum + j.totalDurationMinutes, 0));

	// Search and sort keys are derived once per journey list; typing then only
	// runs a string includes per entry instead of rebuilding dates and case-folding.
	const indexedJourneys = $derived(
		journeys.map((journey) => ({
			journey,
			searchText: [journey.title, journey.firstStopName ?? '', journey.lastStopName ?? '']
				.join('\n')
				.toLocaleLowerCase(),
			created: new Date(journey.createdAt).getTime()
		}))
	);

	const visibleJourneys = $derived.by(() => {
		const term = search.trim().toLocaleLowerCase();
		const matching = term
			? indexedJourneys.filter((entry) => entry.searchText.includes(term))
			: [...indexedJourneys];
		matching.sort((a, b) => {
			if (sort === 'name') return a.journey.title.localeCompare(b.journey.title);
			if (sort === 'duration')
				return b.journey.totalDurationMinutes - a.journey.totalDurationMinutes;
			return b.created - a.created;
		});
		return matching.map((entry) => entry.journey);
	});

	function trackCreate() {
		isCreating = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			isCreating = false;
		};
	}
</script>

<svelte:head><title>Travel Planner</title></svelte:head>

<svelte:window onkeydown={handleKeydown} />

<div class="travel-page pb-8">
	<main id="main" tabindex="-1" class="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
		<!-- masthead -->
		<div class="animate-glide-in flex flex-wrap items-end justify-between gap-3">
			<div>
				<h1
					class="font-display text-3xl leading-tight tracking-[-0.025em] text-[#1b2b3a] sm:text-4xl"
				>
					Travel Planner
				</h1>
			</div>
			<div class="flex items-center gap-2">
				<form method="POST" action="?/create" {@attach fromAction(enhance, () => trackCreate)}>
					<Button type="submit" size="sm" icon={IconAdd} loading={isCreating}>Blank journey</Button>
				</form>
			</div>
		</div>

		<JourneyPlanner />

		{#if journeys.length > 0}
			<div class="grid w-full grid-cols-3 border-y border-[#1b2b3a]/20">
				<StatTile
					value={journeys.length}
					label={journeys.length === 1 ? 'Journey' : 'Journeys'}
					icon={IconHistory}
					delay={0}
				/>
				<StatTile value={totalStops} label="Stops" tone="secondary" icon={IconPin} delay={70} />
				<StatTile
					value={totalDuration > 0 ? formatDuration(totalDuration) : '—'}
					label="Planned time"
					tone="accent"
					icon={IconClock}
					delay={140}
				/>
			</div>
		{/if}

		<!-- Everything that is not a journey, reachable from the root page. -->
		<nav aria-label="More sections" class="grid grid-cols-2 gap-2 sm:grid-cols-4">
			<a
				href="/journeys/map"
				class="group flex items-center gap-2 border border-[#1b2b3a]/20 bg-[#fffdf7] px-3 py-2.5 text-sm font-semibold text-[#1b2b3a] transition-all hover:-translate-y-px hover:border-[#c98a1f] hover:shadow-[3px_4px_0_rgba(27,43,58,0.1)]"
			>
				<IconRoute class="h-4 w-4 shrink-0 text-[#2e5ea8]" />
				<span class="min-w-0 truncate">Routes map</span>
			</a>
			<a
				href="/journeys/completed"
				class="group flex items-center gap-2 border border-[#1b2b3a]/20 bg-[#fffdf7] px-3 py-2.5 text-sm font-semibold text-[#1b2b3a] transition-all hover:-translate-y-px hover:border-[#c98a1f] hover:shadow-[3px_4px_0_rgba(27,43,58,0.1)]"
			>
				<IconCheckCircle class="h-4 w-4 shrink-0 text-[#2f7d58]" />
				<span class="min-w-0 flex-1 truncate">Completed</span>
				{#if data.completedCount > 0}
					<span class="badge badge-sm border-[#2f7d58]/40 text-[#2f7d58]">
						{data.completedCount}
					</span>
				{/if}
			</a>
			<a
				href="/changelog"
				class="group flex items-center gap-2 border border-[#1b2b3a]/20 bg-[#fffdf7] px-3 py-2.5 text-sm font-semibold text-[#1b2b3a] transition-all hover:-translate-y-px hover:border-[#c98a1f] hover:shadow-[3px_4px_0_rgba(27,43,58,0.1)]"
			>
				<IconNewspaper class="h-4 w-4 shrink-0 text-[#a24e2c]" />
				<span class="min-w-0 truncate">Changelog</span>
			</a>
			<a
				href="/settings"
				class="group flex items-center gap-2 border border-[#1b2b3a]/20 bg-[#fffdf7] px-3 py-2.5 text-sm font-semibold text-[#1b2b3a] transition-all hover:-translate-y-px hover:border-[#c98a1f] hover:shadow-[3px_4px_0_rgba(27,43,58,0.1)]"
			>
				<IconSettings class="h-4 w-4 shrink-0 text-[#c98a1f]" />
				<span class="min-w-0 truncate">Settings</span>
			</a>
		</nav>

		<!-- saved journeys -->
		<section aria-labelledby="saved-title">
			<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
				<h2 id="saved-title" class="font-display text-xl tracking-[-0.025em] text-[#1b2b3a]">
					Your journeys
				</h2>
				{#if journeys.length > 0}
					<span class="paper-eyebrow text-[9px]">{journeys.length} in the register</span>
				{/if}
			</div>

			{#if journeys.length === 0}
				<EmptyState
					icon={IconMap}
					accentIcon={IconAutoAwesome}
					title="No journeys yet"
					description="Plan your first trip above, or start with a blank journey and add stops yourself."
				>
					<form method="POST" action="?/create" {@attach fromAction(enhance, () => trackCreate)}>
						<Button type="submit" icon={IconAdd} loading={isCreating}>Create a journey</Button>
					</form>
				</EmptyState>
			{:else}
				<div class="mb-3 flex flex-wrap items-center gap-2">
					<label
						class="flex min-w-[200px] flex-1 items-center gap-2 border border-[#1b2b3a]/25 bg-[#fffdf7] px-3 py-2 focus-within:border-[#a24e2c]"
					>
						<IconSearch class="h-4 w-4 shrink-0 text-[#a24e2c]" />
						<input
							bind:this={searchInput}
							class="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#1b2b3a]/35"
							type="search"
							bind:value={search}
							placeholder="Search journeys or places…"
							aria-label="Search journeys"
						/>
						{#if search}
							<button
								class="text-[#1b2b3a]/40 hover:text-[#a24e2c]"
								aria-label="Clear search"
								onclick={() => (search = '')}
							>
								<IconClose class="h-4 w-4" />
							</button>
						{/if}
					</label>

					<details class="dropdown dropdown-end">
						<summary class="btn btn-sm btn-outline gap-1.5" aria-label="Sort journeys">
							<IconSort class="h-4 w-4" />
							{sortOptions.find((option) => option.value === sort)?.label}
						</summary>
						<ul class="menu dropdown-content rounded-box bg-base-100 z-20 mt-1 w-40 p-2 shadow">
							{#each sortOptions as option (option.value)}
								<li>
									<button
										class={{ 'menu-active': sort === option.value }}
										onclick={() => (sort = option.value)}>{option.label}</button
									>
								</li>
							{/each}
						</ul>
					</details>

					<div class="join" role="group" aria-label="View mode">
						{#each viewOptions as option (option.value)}
							<button
								type="button"
								class={['btn btn-sm join-item', { 'btn-active': view === option.value }]}
								aria-pressed={view === option.value}
								onclick={() => (view = option.value)}>{option.label}</button
							>
						{/each}
					</div>
				</div>

				{#if visibleJourneys.length > 0}
					<div class={view === 'grid' ? 'grid gap-3 sm:grid-cols-2' : 'flex flex-col gap-2.5'}>
						{#each visibleJourneys as journey, i (journey.id)}
							<div
								class={[{ 'animate-fade-in-up': mounted, 'list-deferred': i >= 6 }]}
								style={mounted ? `animation-delay: ${Math.min(i, 8) * 45}ms` : ''}
							>
								<JourneyCard {journey} index={i} href={`/journeys/${journey.id}`} />
							</div>
						{/each}
					</div>
				{:else}
					<div
						class="border border-dashed border-[#1b2b3a]/30 bg-[#fffdf7]/70 px-4 py-10 text-center"
					>
						<p class="font-display text-lg tracking-[-0.025em] text-[#1b2b3a]">
							No match in the register
						</p>
						<p class="mt-1 text-xs text-[#a24e2c]">Try another name or place.</p>
						<button class="btn btn-ghost btn-sm mt-3" onclick={() => (search = '')}
							>Clear search</button
						>
					</div>
				{/if}
			{/if}
		</section>
	</main>
</div>
