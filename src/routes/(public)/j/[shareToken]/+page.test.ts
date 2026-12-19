import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import SharedPage from './+page.svelte';
import { sharedData } from '#lib/__mocks__/fixtures';

// No browser features in these assertions; keeps the map/leaflet import out.
vi.mock('$app/env', () => ({ browser: false, dev: false, building: false, version: 'test' }));

const renderPage = () => render(SharedPage, { data: sharedData as never });

describe('shared journey page', () => {
	it('renders the owner and every stop in order', () => {
		renderPage();
		expect(screen.getByText(/Shared by Alex Reisender/)).toBeInTheDocument();

		const stopHeadings = screen
			.getAllByRole('heading', { level: 2 })
			.map((heading) => heading.textContent?.trim());
		expect(stopHeadings).toEqual(['Berlin Hbf', 'Hamburg Central', 'Lüneburg', 'Hannover Hbf']);
	});

	it('numbers the stops and shows arrival times', () => {
		renderPage();
		for (const number of ['1', '2', '3', '4']) {
			expect(screen.getByText(number), number).toBeInTheDocument();
		}
		// The journey starts at 08:00.
		expect(screen.getByText('08:00 AM')).toBeInTheDocument();
	});

	it('shows the duration fact and the import action', () => {
		renderPage();
		expect(screen.getAllByText(/\d+h( \d+min)?|\d+ min/).length).toBeGreaterThan(0);
		expect(screen.getByRole('button', { name: /Import/ })).toBeInTheDocument();
	});
});
