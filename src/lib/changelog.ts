/**
 * User-facing changelog for the /changelog page.
 *
 * Only list what people notice in the app, in plain words. Leave out internals
 * (database, APIs, refactors, tooling, tests, deployment). One entry per UTC day:
 * merge new changes into the day's existing entry instead of adding a duplicate.
 */
export interface ChangelogEntry {
	/** UTC day, `YYYY-MM-DD`; also the anchor on the page. */
	date: string;
	/** Optional short headline for the day. */
	title?: string;
	changes: string[];
}

export const changelog: ChangelogEntry[] = [
	{
		date: '2026-12-13',
		title: 'Settings and a cleaner navigation',
		changes: [
			'Added a settings page with your account, the changelog and the privacy policy.',
			'Navigation is a left sidebar on desktop; on phones the home page links every section, so there is no bottom bar.',
			'On phones, journey cards now give the title and station names the full width instead of squeezing them beside the route preview.',
			'Line badges in the editor stay readable whatever colour the operator uses.',
			'Longer lists and big itineraries stay smooth while you scroll, search and reorder.',
			'The app’s fonts are served with the app itself, so text looks the same offline.',
			'Keyboard users can skip the navigation with a “Skip to content” link.'
		]
	},
	{
		date: '2026-12-12',
		title: 'A roomier desktop and a changelog',
		changes: [
			'Added this changelog page so you can see what changed and when.',
			'On desktop the navigation is a left sidebar, which frees up vertical space for your journeys.',
			'The departure date field and the journey filters now use the app’s own calendar and dropdown controls.',
			'Journey cards are real links, so you can open a trip in a new tab or copy its address.',
			'The routes map now lists every journey next to the map and fills more of the screen.',
			'Updated the privacy policy to match this app, and fixed sideways scrolling on small screens.'
		]
	},
	{
		date: '2026-11-16',
		title: 'Planning, sharing and a clearer map',
		changes: [
			'Plan a journey from A to B and the app works out the transit connection for you.',
			'Reorder stops, change travel modes and export a journey as JSON in the editor.',
			'Publish a journey as a read-only link, or import a shared journey into your own planner.',
			'The routes map plots all your journeys at once.',
			'Error pages now explain what happened and let you copy the request details.'
		]
	}
];

/** Entries newest first, regardless of the order in the source array. */
export const changelogByDate = [...changelog].sort((a, b) => b.date.localeCompare(a.date));

/** Format an entry date for display, always in UTC so the day never shifts. */
export function formatChangelogDate(date: string): string {
	return new Intl.DateTimeFormat('en', {
		day: 'numeric',
		month: 'long',
		year: 'numeric',
		timeZone: 'UTC'
	}).format(new Date(`${date}T00:00:00Z`));
}
