/**
 * History of the Travel Planner for the /changelog page.
 *
 * Every commit in the repository is represented here, in plain words, split
 * into what is new (`added`) and what got better (`improved`). One entry per
 * UTC day, newest first: an entry keeps growing while work happens on that day.
 */
export interface ChangelogEntry {
	/** UTC day, `YYYY-MM-DD`; also the anchor on the page. */
	date: string;
	/** Optional short headline for the day. */
	title?: string;
	/** New capabilities people can use. */
	added: string[];
	/** Fixes, polish and under-the-hood work people feel. */
	improved: string[];
}

export const changelog: ChangelogEntry[] = [
	{
		date: '2026-12-19',
		title: 'Faster pages, an admin view and a lighter first visit',
		added: [
			'An admin view (for admins only) that shows slow requests, server errors and failing upstream services.'
		],
		improved: [
			'Editing a stop only recalculates the connections that changed, so saves are quicker.',
			'Journey lists load only what they show instead of every map geometry.',
			'First visits download less: the app no longer preloads every screen up front.',
			'The location picker no longer pans the map on every click.',
			'Opening the map in the editor no longer rebuilds the itinerary when you come back.',
			'A routing service that hangs no longer stalls a route calculation.'
		]
	},
	{
		date: '2026-12-13',
		title: 'Settings, polish and performance',
		added: [
			'A settings page with your account, the changelog and the privacy policy.',
			'A “Skip to content” link for keyboard users.'
		],
		improved: [
			'Replaced the bottom dock with a mobile top menu.',
			'Added 77 Öffi connection variation tests.',
			'Removed the mobile nav and link sections from the home page.',
			'Covered the home page links and the removed dock with tests.',
			'Moved the service worker and ESLint config to TypeScript.',
			'Replaced ESLint and Prettier with bun lint and bun fmt.',
			'Capped dev/test memory with --smol.',
			'Fixed the dev-server crash caused by pre-bundling Testing Library.',
			'Self-hosted the fonts so text looks the same offline.',
			'Small labels and line badges stay readable in every operator colour.',
			'Phone journey cards give the title and station names the full width.',
			'Noted the UI and accessibility polish in the changelog.',
			'Formatted package.json with bun fmt.',
			'Off-screen cards are deferred and the entrance stagger is capped.',
			'Segment lookups are indexed and the detail modals load on demand.',
			'Indexed segment lookups for the map and arrival times.',
			'The changelog and privacy pages load instantly, and app updates apply without closing every tab.',
			'Noted the smoother lists and editor in the changelog.'
		]
	},
	{
		date: '2026-12-12',
		title: 'A roomier desktop and a changelog',
		added: ['The changelog page, the app’s own calendar and dropdowns, and a desktop sidebar.'],
		improved: [
			'Updated dependencies and moved to Bun’s formatter, linter and happy-dom tests.',
			'Migrated to the SvelteKit 3 config, modules and error props.',
			'Updated the repository rules for agents.',
			'Added Cally for the calendar and fake-indexeddb for tests.',
			'The app continues anonymously when session validation fails.',
			'Shipped only the daisyUI components in use and pruned custom CSS.',
			'Added unit and component tests with shared fixtures and mocks.',
			'Improved focus visibility, hit areas and itinerary semantics.',
			'Marked one-time server data initialization with untrack.',
			'Merged the day’s user-facing changes into one changelog entry.'
		]
	},
	{
		date: '2026-11-16',
		title: 'The paper-map redesign',
		added: [
			'A subtle install hint for the app.',
			'A redesigned journey list with search and sorting.',
			'A redesigned editor with an itinerary overview and accessible stop reordering.',
			'A from/to journey planner that builds a real trip.',
			'A tabbed app shell and a route overview map.',
			'An itinerary timeline, JSON export and a search shortcut in the editor.',
			'Error pages with safe diagnostics and copyable request details.',
			'Themed error pages for every route group.'
		],
		improved: [
			'Added contribution rules for the agents working on the repo.',
			'Unified the daisyUI palette with paper-and-ink design tokens.',
			'Added an offline visual harness for every screen.',
			'Restyled the shared components as ink-and-paper controls.',
			'Restyled the shared journey page with a timeline and copy-link.',
			'Brought the completed, login and error pages into the paper design.',
			'Reactive state is serialized safely before local snapshots are written.',
			'Aligned the install manifest, icons and share sheet with the design.',
			'Added the Vercel deployment config and deploy docs.',
			'Applied the formatter across the codebase.',
			'Preview screens remount when switching samples.',
			'The empty-state sample uses its own cache key.',
			'Moved the design system to lib/ui.',
			'Grouped components by feature.',
			'Moved offline storage and local drafts under lib/offline.',
			'Documented the feature-based layout and workflows.',
			'Refreshed the paper-map design system.',
			'Trimmed filler copy and added subtle planning animations.',
			'Documented the planning-first flow and new features.',
			'The /api/env probe answers without exposing configuration.',
			'The editor renders on a hard refresh.',
			'Triggered a fresh deployment.'
		]
	},
	{
		date: '2026-08-25',
		title: 'Local-first editing',
		added: ['Local-first editing: changes are saved on your device immediately.'],
		improved: [
			'Recorded the local-first work for contributors.',
			'Local journey drafts survive a reload.'
		]
	},
	{
		date: '2026-08-22',
		title: 'Confirmed connections and offline maps',
		added: [
			'Confirmed transit routes with a configurable transfer buffer.',
			'A free transit fallback and request IDs for support.',
			'Offline transit maps and Deutschlandticket filters.'
		],
		improved: [
			'Documented the transfer-time migration.',
			'Recognized confirmed vehicle legs.',
			'Clarified transit details and reload errors.',
			'Improved journey maps and transit controls.',
			'Preserved routes when a transit provider fails.',
			'Leaflet maps no longer break server rendering.'
		]
	},
	{
		date: '2026-08-20',
		title: 'A tidier codebase',
		added: [],
		improved: ['Moved the design system into its own components/ui folder.']
	},
	{
		date: '2026-07-10',
		title: 'Dependency update',
		added: [],
		improved: ['Updated dependencies.']
	},
	{
		date: '2026-05-15',
		title: 'Navigating and sharing on the road',
		added: [
			'A journey summary on the shared page.',
			'Live Öffi details in the transit modal.',
			'GPS navigation.',
			'A minimap on the shared journey.',
			'Importing a shared journey, with its transit, into your own planner.'
		],
		improved: [
			'Cleaned up stop dragging.',
			'Switched the maps to sveaflet.',
			'Fixed the maps inside the modals.',
			'Fixed the modals on the shared journey page.',
			'Fixed sharing and the paper theme styles.',
			'Cleared the type-check errors.'
		]
	},
	{
		date: '2026-05-14',
		title: 'Journeys and segments',
		added: ['Richer transit segments with more details.'],
		improved: [
			'Rebuilt the app around journeys and segments.',
			'Fixed the journey map layout and data.',
			'Drew a nicer train marker on the big map.'
		]
	},
	{
		date: '2026-03-26',
		title: 'Dependency update',
		added: [],
		improved: ['Updated dependencies.']
	},
	{
		date: '2026-03-17',
		title: 'Dependency update',
		added: [],
		improved: ['Updated dependencies.']
	},
	{
		date: '2026-02-04',
		title: 'Dependency update',
		added: [],
		improved: ['Updated dependencies.']
	},
	{
		date: '2026-01-03',
		title: 'OpenStreetMap locations',
		added: ['Browse and search locations from OpenStreetMap.'],
		improved: []
	},
	{
		date: '2025-12-16',
		title: 'Trip sharing',
		added: ['Sharing a trip with a share modal and share links.'],
		improved: []
	},
	{
		date: '2025-12-12',
		title: 'Real transit connections',
		added: ['Real Öffi connections and station search.'],
		improved: ['Fixed the settings modal and the editor layout.', 'Kept fixing connection lookups.']
	},
	{
		date: '2025-12-09',
		title: 'Walking routes and first transit lookups',
		added: [
			'Walking paths that follow real streets instead of straight lines.',
			'Custom map markers.',
			'The first German public-transport lookups.'
		],
		improved: [
			'Reformatted the code and pruned dependencies.',
			'Folded the transport dialog into the editor.'
		]
	},
	{
		date: '2025-12-03',
		title: 'Phones and a single timeline',
		added: [],
		improved: ['Made the map and sidebar usable on phones.', 'Removed the duplicate timeline.']
	},
	{
		date: '2025-12-02',
		title: 'A sturdier trip screen',
		added: [],
		improved: [
			'Split the trip screen into map, timeline and transport parts.',
			'Fixed the modal and the map interactions.',
			'Polished the map, sidebar and transport editor.',
			'Reworked the sidebar layout and category badges.',
			'Fixed loading on the edit location page.',
			'Fixed the public location page data.',
			'Removed an unused export endpoint.'
		]
	},
	{
		date: '2025-11-30',
		title: 'The first version',
		added: [
			'The Travel Planner app, with locations on a map and a sidebar list.',
			'A share-location page for sending a place to someone.'
		],
		improved: ['Reworked the location flow and the root layout.']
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
