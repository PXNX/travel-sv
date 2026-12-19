<script lang="ts">
	import PageHeader from '#lib/ui/PageHeader.svelte';
</script>

<svelte:head>
	<title>Privacy Policy — Travel Planner</title>
</svelte:head>

<PageHeader title="Privacy Policy" subtitle="How Travel Planner handles your data" backHref="/" />

<main class="travel-page pb-8">
	<article class="policy mx-auto max-w-3xl px-4 py-6 sm:px-6">
		<p>
			<strong>Effective date:</strong> 12 December 2026<br />
			<strong>Last updated:</strong> 12 December 2026
		</p>

		<h2>1. Introduction</h2>
		<p>
			Travel Planner (“the app”) is a personal travel planner. This policy explains which data the
			app processes, why, and the rights you have under the General Data Protection Regulation (EU)
			2016/679 (“GDPR”).
		</p>

		<h2>2. Data controller</h2>
		<p>
			The controller for the data described here is the operator of Travel Planner, reachable
			through
			<a class="link link-primary" href="https://github.com/PXNX/travel-sv"
				>github.com/PXNX/travel-sv</a
			>.
		</p>

		<h2>3. What data is processed</h2>
		<ul>
			<li>
				<strong>Account data:</strong> when you sign in with Google, we receive your Google account id,
				email address, display name and avatar URL. We never see your Google password.
			</li>
			<li>
				<strong>Travel data:</strong> journeys, stops, notes, travel segments and settings you create
				in the app, stored in our Postgres database.
			</li>
			<li>
				<strong>Shared links:</strong> a journey you publish is readable by anyone with its link. Importing
				a shared journey copies it into your account.
			</li>
			<li>
				<strong>Local data:</strong> cached journeys, drafts, map search results and preferences are kept
				in your browser (IndexedDB and localStorage) so the app works offline. You can remove them by
				clearing site data.
			</li>
			<li>
				<strong>Technical data:</strong> the server logs request metadata (method, path, status, duration,
				request id, account id and error details) to operate and secure the service. IP addresses are
				only processed as part of serving requests.
			</li>
			<li>
				<strong>Cookies:</strong> one session cookie keeps you signed in. There are no advertising or
				analytics cookies.
			</li>
		</ul>

		<h2>4. Map tiles and external services</h2>
		<p>
			Maps load tiles from OpenStreetMap, ArcGIS (satellite imagery), OpenRailwayMap and memomaps,
			and place search uses Nominatim. Those providers receive the usual request data, including
			your IP address, when your browser loads a tile or a search result. Transit connections are
			requested from public transport APIs (DB Transport REST and Transitous). Their own policies
			apply to that processing.
		</p>

		<h2>5. Why we process it (legal basis)</h2>
		<ul>
			<li>
				<strong>Providing the service</strong> you asked for - Article 6(1)(b) GDPR (account, journeys,
				sharing).
			</li>
			<li>
				<strong>Security and abuse prevention</strong> - Article 6(1)(f) GDPR (logs, rate limits).
			</li>
			<li>
				<strong>Legal obligations</strong> - Article 6(1)(c) GDPR where retention is required.
			</li>
		</ul>

		<h2>6. Sharing</h2>
		<p>
			We do not sell or rent personal data. Data is shared only with the service providers that host
			the app and its database, with authorities when legally required, or with others when you
			explicitly publish or import a journey.
		</p>

		<h2>7. Retention</h2>
		<p>
			Journeys stay in your account until you delete them (or delete your account). Local caches
			stay in your browser until you clear them or they expire. Server logs are kept only as long as
			needed for operation and security.
		</p>

		<h2>8. Your rights</h2>
		<ul>
			<li>Access to your data</li>
			<li>Correction of inaccurate data</li>
			<li>Erasure (“right to be forgotten”)</li>
			<li>Restriction of processing</li>
			<li>Data portability - the editor can export a journey as JSON</li>
			<li>Objection to processing based on legitimate interests</li>
		</ul>
		<p>
			Exercise them through
			<a class="link link-primary" href="https://github.com/PXNX/travel-sv/issues"
				>the project's issue tracker</a
			>. You also have the right to complain to your local data protection authority.
		</p>

		<h2>9. Security</h2>
		<p>
			Access is protected by OAuth sign-in with HTTP-only session cookies, and only the owner of a
			journey can edit it. Shared journeys are read-only unless imported. No system is perfectly
			secure, so please keep your Google account protected.
		</p>

		<h2>10. Changes</h2>
		<p>
			When this policy changes, the “last updated” date above changes too. Significant changes will
			be noted in the app's changelog.
		</p>
	</article>
</main>

<style>
	/* The handful of prose rules this page needs, instead of the whole
	   @tailwindcss/typography plugin in the global CSS bundle. */
	.policy :where(p, ul) {
		margin: 0.75rem 0;
		line-height: 1.7;
		color: color-mix(in srgb, var(--color-base-content) 85%, transparent);
	}
	.policy h2 {
		font-family: var(--font-display);
		font-size: 1.25rem;
		letter-spacing: -0.02em;
		margin: 1.75rem 0 0.5rem;
		color: var(--color-base-content);
	}
	.policy ul {
		padding-left: 1.25rem;
		list-style: disc;
	}
	.policy li {
		margin: 0.35rem 0;
	}
	.policy strong {
		color: var(--color-base-content);
		font-weight: 600;
	}
	@media (min-width: 640px) {
		.policy {
			font-size: 1.0625rem;
		}
	}
</style>
