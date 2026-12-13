<script lang="ts">
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import { changelogByDate, formatChangelogDate } from '#lib/changelog';
	import IconSpark from '~icons/material-symbols/auto-awesome-rounded';
	import IconHistory from '~icons/material-symbols/history-rounded';
</script>

<svelte:head><title>Changelog — Travel Planner</title></svelte:head>

{#snippet changeList(items: string[], marker: string, tone: string)}
	<ul class="mt-1.5 space-y-1.5">
		{#each items as change (change)}
			<li class="flex gap-2 text-sm leading-relaxed text-[#1b2b3a]/80">
				<span aria-hidden="true" class="mt-0.5 {tone}">{marker}</span>
				<span>{change}</span>
			</li>
		{/each}
	</ul>
{/snippet}

<PageHeader title="Changelog" subtitle="Everything that changed" backHref="/" />

<main class="travel-page pb-8">
	<div class="mx-auto max-w-3xl p-4 sm:p-6">
		{#if changelogByDate.length === 0}
			<div class="border border-dashed border-[#1b2b3a]/30 bg-[#fffdf7]/70 px-4 py-12 text-center">
				<IconHistory class="mx-auto h-8 w-8 text-[#a24e2c]" />
				<p class="font-display mt-2 text-lg tracking-[-0.025em] text-[#1b2b3a]">
					Nothing published yet
				</p>
				<p class="mt-1 text-xs text-[#1b2b3a]/60">New entries appear here after each release.</p>
			</div>
		{:else}
			<ol class="timeline timeline-vertical timeline-compact">
				{#each changelogByDate as entry, i (entry.date)}
					<li id={entry.date} class="scroll-mt-24">
						<div class="timeline-start mb-1 md:mb-0 md:pt-4">
							<time datetime={entry.date} class="paper-eyebrow text-[10px]">
								{formatChangelogDate(entry.date)}
							</time>
						</div>
						<div class="timeline-middle text-[#a24e2c]">
							<IconSpark class="h-4 w-4" />
						</div>
						<div class="timeline-end timeline-box paper-sheet my-2 w-full text-left">
							{#if entry.title}
								<h2 class="font-display text-lg leading-tight tracking-[-0.025em] text-[#1b2b3a]">
									{entry.title}
								</h2>
							{/if}
							{#if entry.added.length > 0}
								<h3 class="paper-eyebrow mt-3 text-[10px] text-[#2f7d58]">New</h3>
								{@render changeList(entry.added, '＋', 'text-[#2f7d58]')}
							{/if}
							{#if entry.improved.length > 0}
								<h3 class="paper-eyebrow mt-3 text-[10px]">Improved</h3>
								{@render changeList(entry.improved, '◆', 'text-[#c98a1f]')}
							{/if}
						</div>
						{#if i < changelogByDate.length - 1}
							<hr />
						{/if}
					</li>
				{/each}
			</ol>
		{/if}
	</div>
</main>
