/**
 * Mock of `$app/state` for component tests.
 *
 * `page` is reactive (`$state`), so tests can call `setPage()` after mounting and
 * components that read `page.url` inside `$derived` update as they would in the app.
 */

export interface MockPage {
	url: URL;
	params: Record<string, string>;
	route: { id: string | null };
	status: number;
	error: App.Error | null;
	data: Record<string, unknown>;
	form: unknown;
	state: Record<string, unknown>;
}

function freshPage(): MockPage {
	return {
		url: new URL('http://localhost:3021/'),
		params: {},
		route: { id: '/' },
		status: 200,
		error: null,
		data: {},
		form: null,
		state: {}
	};
}

export const page = $state<MockPage>(freshPage());

export const navigating = $state({
	from: null as URL | null,
	to: null as URL | null,
	type: null as 'load' | 'form' | 'leave' | null,
	willUnload: false,
	delta: null as number | null
});

export const updated = $state({
	current: false,
	check: async () => false
});

/** Set parts of the mocked page, e.g. `setPage({ url: '/journeys/map' })`. */
export function setPage(overrides: Partial<Omit<MockPage, 'url'>> & { url?: string | URL } = {}) {
	const { url, ...rest } = overrides;
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a plain URL is what $app/state exposes
	page.url = url instanceof URL ? url : new URL(url ?? '/', 'http://localhost:3021');
	Object.assign(page, rest);
}

/** Restore the default page between tests. */
export function resetPage() {
	Object.assign(page, freshPage());
}
