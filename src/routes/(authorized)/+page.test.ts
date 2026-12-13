import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import type { PageData } from './$types';
import HomePage from './+page.svelte';
import { emptyIndexData, indexData } from '#lib/__mocks__/fixtures';

const asPageData = (data: unknown) => data as PageData;

vi.mock('#lib/offline/local', () => ({
	cacheJourneyList: vi.fn(async () => {}),
	getCachedJourneyList: vi.fn(async () => null)
}));

describe('Home page', () => {
	it('links the important sections directly from the root page', () => {
		render(HomePage, { data: asPageData(indexData) });
		const links: [RegExp, string][] = [
			[/routes map/i, '/journeys/map'],
			[/completed/i, '/journeys/completed'],
			[/changelog/i, '/changelog'],
			[/settings/i, '/settings']
		];
		for (const [name, href] of links) {
			expect(screen.getByRole('link', { name }), String(name)).toHaveAttribute('href', href);
		}
	});

	it('shows the completed count on the archive link', () => {
		render(HomePage, { data: asPageData(indexData) });
		const link = screen.getByRole('link', { name: /completed/i });
		expect(link).toHaveTextContent(String(indexData.completedCount));
	});

	it('renders the empty state when there are no journeys', () => {
		render(HomePage, { data: asPageData(emptyIndexData) });
		expect(screen.getByText('No journeys yet')).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /changelog/i })).toHaveAttribute('href', '/changelog');
	});
});
