import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import RouteSparkline from './RouteSparkline.svelte';
import { stops } from '#lib/__mocks__/fixtures';

const coords = stops.map((stop) => ({ lat: stop.lat, lon: stop.lon }));

describe('RouteSparkline', () => {
	it('draws a path and endpoint dots for coordinates', () => {
		const { container } = render(RouteSparkline, { coords });
		const svg = container.querySelector('svg');
		expect(svg).not.toBeNull();
		expect(container.querySelectorAll('path')).toHaveLength(1);
		expect(container.querySelectorAll('circle')).toHaveLength(2);
	});

	it('renders a neutral placeholder without coordinates', () => {
		const { container } = render(RouteSparkline, { coords: [] });
		expect(container.querySelectorAll('circle')).toHaveLength(0);
		expect(container.querySelector('path')).not.toBeNull();
	});

	it('is hidden from assistive technology', () => {
		render(RouteSparkline, { coords });
		expect(screen.getByTestId('route-sparkline')).toHaveAttribute('aria-hidden', 'true');
	});

	it('merges a custom class', () => {
		render(RouteSparkline, { coords, class: 'h-full' });
		expect(screen.getByTestId('route-sparkline')).toHaveClass('h-full');
	});
});
