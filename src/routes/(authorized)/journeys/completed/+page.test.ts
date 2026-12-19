import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import CompletedPage from './+page.svelte';
import { completedData } from '#lib/__mocks__/fixtures';

const renderPage = (data: unknown = completedData) =>
	render(CompletedPage, { data: data as never });

describe('completed trips page', () => {
	it('lists the archived journeys with totals', () => {
		renderPage();
		expect(screen.getAllByText('Paris Spring Break').length).toBeGreaterThan(0);
		expect(screen.getAllByText('Odense & Copenhagen').length).toBeGreaterThan(0);
		expect(screen.getByText('Trips')).toBeInTheDocument();
	});

	it('filters by name and clears the search', async () => {
		renderPage();
		const input = screen.getByPlaceholderText('Search completed trips by name');

		await fireEvent.input(input, { target: { value: 'paris' } });
		expect(screen.getAllByText('Paris Spring Break').length).toBeGreaterThan(0);
		expect(screen.queryByText('Odense & Copenhagen')).toBeNull();

		await fireEvent.click(screen.getByLabelText('Clear search'));
		expect(screen.getAllByText('Odense & Copenhagen').length).toBeGreaterThan(0);
	});

	it('shows a no-match state', async () => {
		renderPage();
		await fireEvent.input(screen.getByPlaceholderText('Search completed trips by name'), {
			target: { value: 'nowhere' }
		});
		expect(screen.getByText(/No trip matches/)).toBeInTheDocument();
	});

	it('shows the empty state without journeys', () => {
		renderPage({ journeys: [] });
		expect(screen.getByText('No completed trips yet')).toBeInTheDocument();
	});
});
