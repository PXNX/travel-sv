import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import Segmented from './Segmented.svelte';

const options = [
	{ value: 'walk', label: 'Walk' },
	{ value: 'transit', label: 'Transit' },
	{ value: 'drive', label: 'Drive' }
];

describe('Segmented', () => {
	it('renders a labelled radio group with the current value checked', () => {
		render(Segmented, { options, value: 'transit', ariaLabel: 'Travel mode' });
		expect(screen.getByRole('radiogroup', { name: 'Travel mode' })).toBeInTheDocument();
		const radios = screen.getAllByRole('radio');
		expect(radios).toHaveLength(3);
		expect(radios[1]).toHaveAttribute('aria-checked', 'true');
		expect(radios[0]).toHaveAttribute('aria-checked', 'false');
	});

	it('reports the clicked value', async () => {
		const onchange = vi.fn();
		render(Segmented, { options, value: 'walk', onchange });
		await fireEvent.click(screen.getByRole('radio', { name: 'Drive' }));
		expect(onchange).toHaveBeenCalledWith('drive');
	});

	it('disables every option', () => {
		render(Segmented, { options, value: 'walk', disabled: true });
		for (const radio of screen.getAllByRole('radio')) expect(radio).toBeDisabled();
	});
});
