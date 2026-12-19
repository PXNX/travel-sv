import { beforeEach, describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import AppNav from './AppNav.svelte';
import { resetPage, setPage } from '#lib/__mocks__/state.svelte';

const children = createRawSnippet(() => ({
	render: () => '<main>content</main>'
}));

const currentLinks = (name: string) =>
	screen
		.getAllByRole('link', { name })
		.filter((link) => link.getAttribute('aria-current') === 'page');

beforeEach(() => {
	resetPage();
});

describe('AppNav', () => {
	it('renders the five destinations and the page content', () => {
		render(AppNav, { children });
		for (const name of ['Plan', 'Routes', 'Done', 'News', 'Settings']) {
			expect(screen.getAllByRole('link', { name }).length, name).toBeGreaterThan(0);
		}
		expect(screen.getByText('content')).toBeInTheDocument();
	});

	it('marks the planner tab on the home page', () => {
		render(AppNav, { children });
		expect(currentLinks('Plan').length).toBeGreaterThan(0);
		expect(currentLinks('Routes')).toHaveLength(0);
	});

	it('keeps the planner tab active in the journey editor', () => {
		setPage({ url: '/journeys/12' });
		render(AppNav, { children });
		expect(currentLinks('Plan').length).toBeGreaterThan(0);
	});

	it('activates the routes tab on the map', () => {
		setPage({ url: '/journeys/map' });
		render(AppNav, { children });
		expect(currentLinks('Routes').length).toBeGreaterThan(0);
		expect(currentLinks('Plan')).toHaveLength(0);
	});

	it('activates the changelog tab', () => {
		setPage({ url: '/changelog' });
		render(AppNav, { children });
		expect(currentLinks('News').length).toBeGreaterThan(0);
	});

	it('shows the admin tab only for admins', () => {
		const { unmount } = render(AppNav, { children });
		expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();
		unmount();

		render(AppNav, { children, isAdmin: true });
		expect(screen.getAllByRole('link', { name: 'Admin' }).length).toBeGreaterThan(0);
	});
});

describe('AppNav without a bottom dock', () => {
	it('renders no bottom navigation bar', () => {
		const { container } = render(AppNav, { children });
		expect(container.querySelector('.dock')).toBeNull();
		expect(screen.queryByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
	});
});
