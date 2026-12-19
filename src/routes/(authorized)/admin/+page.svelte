<script lang="ts">
	import type { PageData } from './$types';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import StatTile from '#lib/ui/StatTile.svelte';
	import Card from '#lib/ui/Card.svelte';
	import IconError from '~icons/material-symbols/error-outline-rounded';
	import IconCloud from '~icons/material-symbols/cloud-off-outline-rounded';
	import IconTimer from '~icons/material-symbols/timer-outline-rounded';
	import IconEvents from '~icons/material-symbols/monitoring-rounded';

	let { data }: { data: PageData } = $props();

	const KIND_LABEL: Record<string, string> = {
		request: 'Slow / failed requests',
		error: 'Server errors',
		upstream: 'Upstream calls'
	};

	function shortTime(iso: string): string {
		return new Date(iso).toLocaleString('en-US', {
			month: 'short',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		});
	}

	function metaMessage(meta: string | null): string {
		if (!meta) return '';
		try {
			const parsed = JSON.parse(meta) as { message?: string; error?: string };
			return parsed.message ?? parsed.error ?? '';
		} catch {
			return '';
		}
	}
</script>

<svelte:head><title>Admin · Telemetry</title></svelte:head>

<PageHeader title="Admin" subtitle="Telemetry of the last {data.windowDays} days" backHref="/" />

<main id="main" tabindex="-1" class="travel-page mx-auto max-w-5xl p-4 sm:p-6">
	<section class="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Telemetry totals">
		<StatTile value={data.totals.events} label="Kept events" icon={IconEvents} tone="primary" />
		<StatTile
			value={data.totals.errors}
			label="Server errors"
			icon={IconError}
			tone="secondary"
			delay={40}
		/>
		<StatTile
			value={data.totals.slowRequests}
			label="Slow requests"
			icon={IconTimer}
			tone="accent"
			delay={80}
		/>
		<StatTile
			value={data.totals.upstreamFailures}
			label="Upstream issues"
			icon={IconCloud}
			tone="neutral"
			delay={120}
		/>
	</section>

	<section class="mt-5" aria-label="Events per day">
		<h2 class="font-display mb-2 text-lg tracking-[-0.025em]">Events per day</h2>
		<Card padding="sm">
			{#if data.byDay.length === 0}
				<p class="text-xs text-[#1b2b3a]/55">
					Nothing recorded yet. Only slow requests, server errors and upstream failures are kept.
				</p>
			{:else}
				<ul class="flex flex-col gap-1">
					{#each data.byDay as row (row.day + row.kind)}
						<li class="flex items-center justify-between gap-3 text-xs">
							<span class="text-[#1b2b3a]/60 tabular-nums">{row.day}</span>
							<span class="flex-1 truncate">{KIND_LABEL[row.kind] ?? row.kind}</span>
							<span class="font-display tabular-nums">{row.total}</span>
						</li>
					{/each}
				</ul>
			{/if}
		</Card>
	</section>

	<div class="mt-5 grid gap-5 lg:grid-cols-2">
		<section aria-label="Upstream services">
			<h2 class="font-display mb-2 text-lg tracking-[-0.025em]">Upstream services</h2>
			<Card padding="sm">
				{#if data.upstreams.length === 0}
					<p class="text-xs text-[#1b2b3a]/55">All upstream calls were fast and successful.</p>
				{:else}
					<table class="table-xs table w-full">
						<thead>
							<tr>
								<th>Service</th>
								<th class="text-right">Issues</th>
								<th class="text-right">Avg</th>
								<th class="text-right">Max</th>
							</tr>
						</thead>
						<tbody>
							{#each data.upstreams as row (row.name)}
								<tr>
									<td class="font-mono text-[11px]">{row.name}</td>
									<td class="text-right tabular-nums">{row.failures}/{row.calls}</td>
									<td class="text-right tabular-nums">{row.avgMs} ms</td>
									<td class="text-right tabular-nums">{row.maxMs} ms</td>
								</tr>
							{/each}
						</tbody>
					</table>
				{/if}
			</Card>
		</section>

		<section aria-label="Slowest requests">
			<h2 class="font-display mb-2 text-lg tracking-[-0.025em]">Slowest requests</h2>
			<Card padding="sm">
				{#if data.requestPaths.length === 0}
					<p class="text-xs text-[#1b2b3a]/55">No slow or failed request was recorded.</p>
				{:else}
					<table class="table-xs table w-full">
						<thead>
							<tr>
								<th>Route</th>
								<th class="text-right">Count</th>
								<th class="text-right">Avg</th>
								<th class="text-right">Max</th>
							</tr>
						</thead>
						<tbody>
							{#each data.requestPaths as row (row.name)}
								<tr>
									<td class="max-w-44 truncate text-[11px]">{row.name}</td>
									<td class="text-right tabular-nums">{row.calls}</td>
									<td class="text-right tabular-nums">{row.avgMs} ms</td>
									<td class="text-right tabular-nums">{row.maxMs} ms</td>
								</tr>
							{/each}
						</tbody>
					</table>
				{/if}
			</Card>
		</section>
	</div>

	<section class="mt-5" aria-label="Recent errors">
		<h2 class="font-display mb-2 text-lg tracking-[-0.025em]">Recent errors</h2>
		<Card padding="sm">
			{#if data.recentErrors.length === 0}
				<p class="text-xs text-[#1b2b3a]/55">No server errors recorded.</p>
			{:else}
				<ul class="flex flex-col divide-y divide-[#1b2b3a]/10">
					{#each data.recentErrors as row (row.id)}
						<li class="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2 text-xs">
							<span class="font-display text-[13px]">{row.name}</span>
							{#if row.status}<span class="badge badge-error badge-xs">{row.status}</span>{/if}
							<span class="truncate text-[#1b2b3a]/55">{row.path}</span>
							<span class="ml-auto shrink-0 text-[#1b2b3a]/45 tabular-nums"
								>{shortTime(row.createdAt)}</span
							>
							<span class="w-full font-mono text-[10px] text-[#1b2b3a]/50">
								{metaMessage(row.meta)}
								{row.requestId ? ` · request ${row.requestId}` : ''}
							</span>
						</li>
					{/each}
				</ul>
			{/if}
		</Card>
	</section>

	<p class="mt-5 text-[11px] leading-relaxed text-[#1b2b3a]/45">
		Only notable events are kept: requests over 3 s or failed, server errors, and upstream calls
		that failed or were slow. Entries older than 30 days are pruned. Full request logs live in the
		platform log viewer.
	</p>
</main>
