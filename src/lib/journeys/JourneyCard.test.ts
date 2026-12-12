import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import JourneyCard from './JourneyCard.svelte';
import { journeyWithDerived, baseJourney } from '#lib/__mocks__/fixtures';

describe('JourneyCard', () => {
	it('shows the title, endpoints, stop count and duration', () => {
		render(JourneyCard, { journey: journeyWithDerived });
		expect(screen.getByRole('heading', { name: journeyWithDerived.title })).toBeInTheDocument();
		expect(screen.getByText('Berlin Hbf')).toBeInTheDocument();
		expect(screen.getByText('Hannover Hbf')).toBeInTheDocument();
		expect(screen.getByText('4 stops')).toBeInTheDocument();
		expect(screen.getByText('7h 3min')).toBeInTheDocument();
	});

	it('links to the journey when href is given', () => {
		render(JourneyCard, { journey: journeyWithDerived, href: '/journeys/1' });
		expect(screen.getByRole('link')).toHaveAttribute('href', '/journeys/1');
	});

	it('shows the public badge only for published journeys', () => {
		const { unmount } = render(JourneyCard, { journey: journeyWithDerived });
		expect(screen.getByText('Public')).toBeInTheDocument();
		unmount();

		render(JourneyCard, { journey: { ...journeyWithDerived, isPublic: false } });
		expect(screen.queryByText('Public')).not.toBeInTheDocument();
	});

	it('shows the done badge for completed journeys', () => {
		render(JourneyCard, { journey: { ...journeyWithDerived, isCompleted: true } });
		expect(screen.getByText('Done')).toBeInTheDocument();
	});

	it('falls back to an open date and empty endpoints', () => {
		render(JourneyCard, {
			journey: {
				...journeyWithDerived,
				...baseJourney,
				startDatetime: null,
				firstStopName: null,
				lastStopName: null,
				stopCount: 0,
				totalDurationMinutes: 0,
				stopCoords: []
			}
		});
		expect(screen.getAllByText('Date open').length).toBeGreaterThan(0);
		expect(screen.getByText('No stops yet')).toBeInTheDocument();
		expect(screen.getByText('—')).toBeInTheDocument();
	});

	it('draws a sparkline only when coordinates exist', () => {
		const { unmount } = render(JourneyCard, { journey: journeyWithDerived });
		expect(screen.getByTestId('route-sparkline')).toBeInTheDocument();
		unmount();

		render(JourneyCard, { journey: { ...journeyWithDerived, stopCoords: [] } });
		expect(screen.queryByTestId('route-sparkline')).not.toBeInTheDocument();
	});
});
