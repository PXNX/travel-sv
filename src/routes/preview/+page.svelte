<script lang="ts">
	// Dev-only visual harness. The real screens need OAuth + Postgres; this route
	// renders the same components with sample data so UI work can be reviewed offline.
	// Pick a screen with ?screen=<id> so a viewport sweep can open each one directly.
	/* eslint-disable @typescript-eslint/no-explicit-any -- fixtures cast onto generated route data types */
	import { dev } from '$app/env';
	import { page } from '$app/state';
	import AppNav from '#lib/app/AppNav.svelte';
	import {
		completedData,
		editorData,
		demoUser,
		emptyIndexData,
		indexData,
		journeyList,
		sharedData
	} from '#lib/__mocks__/fixtures';

	import IndexPage from '../(authorized)/+page.svelte';
	import EditorPage from '../(authorized)/journeys/[id]/+page.svelte';
	import CompletedPage from '../(authorized)/journeys/completed/+page.svelte';
	import MapPage from '../(authorized)/journeys/map/+page.svelte';
	import SettingsPage from '../(authorized)/settings/+page.svelte';
	import SharedPage from '../(public)/j/[shareToken]/+page.svelte';
	import LoginPage from '../(public)/auth/login/+page.svelte';
	import ChangelogPage from '../changelog/+page.svelte';
	import PrivacyPage from '../privacy-policy/+page.svelte';
	import ErrorPage from '../+error.svelte';
	import AppErrorPage from '../(authorized)/+error.svelte';
	import PublicErrorPage from '../(public)/+error.svelte';

	function showInstallHint() {
		try {
			localStorage.removeItem('travel-install-hint-dismissed');
		} catch {
			// ignore
		}
		const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
			prompt: () => Promise<void>;
			userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
		};
		event.prompt = async () => {};
		event.userChoice = Promise.resolve({ outcome: 'accepted' as const });
		window.dispatchEvent(event);
	}

	const screens = [
		{ id: 'index', label: 'Journeys' },
		{ id: 'editor', label: 'Editor' },
		{ id: 'completed', label: 'Completed' },
		{ id: 'shared', label: 'Shared' },
		{ id: 'empty', label: 'Empty state' },
		{ id: 'map', label: 'Routes map' },
		{ id: 'settings', label: 'Settings' },
		{ id: 'changelog', label: 'Changelog' },
		{ id: 'privacy', label: 'Privacy' },
		{ id: 'login', label: 'Login' },
		{ id: 'error', label: 'Error' },
		{ id: 'error-app', label: 'App error' },
		{ id: 'error-public', label: 'Public error' }
	] as const;

	type Screen = (typeof screens)[number]['id'];

	function screenFromUrl(): Screen {
		const requested = page.url.searchParams.get('screen');
		return screens.some((s) => s.id === requested) ? (requested as Screen) : 'index';
	}

	let screen = $state<Screen>(screenFromUrl());

	function choose(id: Screen) {
		screen = id;
	}

	const shellScreens: Screen[] = ['index', 'editor', 'completed', 'empty', 'map', 'settings'];
</script>

<svelte:head><title>UI Preview — travel-sv</title></svelte:head>

{#if dev}
	<nav
		class="border-primary bg-primary sticky top-0 z-[6000] flex min-h-0 flex-wrap items-center gap-1 border-b px-3 py-2"
		aria-label="Preview screens"
	>
		<span
			class="badge badge-outline badge-warning mr-2 text-[0.7rem] font-extrabold tracking-widest"
		>
			UI
		</span>
		{#each screens as s (s.id)}
			<button
				class="btn btn-ghost btn-xs {screen === s.id
					? 'btn-active bg-warning text-primary'
					: 'text-primary-content'}"
				onclick={() => choose(s.id)}>{s.label}</button
			>
		{/each}
		<button class="btn btn-ghost btn-xs text-warning ml-auto" onclick={showInstallHint}>
			Install hint
		</button>
	</nav>

	<div class="min-h-[calc(100dvh-3rem)]">
		{#key screen}
			{#if shellScreens.includes(screen)}
				<AppNav>
					{#if screen === 'index'}
						<IndexPage data={indexData as any} />
					{:else if screen === 'editor'}
						<EditorPage data={editorData as any} />
					{:else if screen === 'completed'}
						<CompletedPage data={completedData as any} />
					{:else if screen === 'map'}
						<MapPage data={{ journeys: journeyList } as any} />
					{:else if screen === 'settings'}
						<SettingsPage data={{ user: demoUser, requestId: 'preview' } as any} />
					{:else}
						<IndexPage data={emptyIndexData as any} />
					{/if}
				</AppNav>
			{:else if screen === 'shared'}
				<SharedPage data={sharedData as any} />
			{:else if screen === 'changelog'}
				<ChangelogPage />
			{:else if screen === 'privacy'}
				<PrivacyPage />
			{:else if screen === 'login'}
				<LoginPage />
			{:else if screen === 'error'}
				<ErrorPage error={{ status: 404, message: 'Not found', requestId: 'd3m0-4b71-9f2a' }} />
			{:else if screen === 'error-app'}
				<AppErrorPage
					error={{
						status: 500,
						message: 'Database unavailable',
						hint: 'The service could not reach its database.',
						requestId: '5a17-9c02-8e4b'
					}}
				/>
			{:else if screen === 'error-public'}
				<PublicErrorPage
					error={{ status: 404, message: 'Not found', requestId: 'b7e1-3d90-2f6a' }}
				/>
			{/if}
		{/key}
	</div>
{:else}
	<main class="travel-page grid min-h-screen place-items-center p-6">
		<p class="border-accent border-l-[3px] pl-2.5">Not found</p>
	</main>
{/if}
