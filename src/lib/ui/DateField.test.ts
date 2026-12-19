import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/svelte';
import DateField from './DateField.svelte';

describe('DateField', () => {
	it('shows a neutral placeholder without a value', () => {
		render(DateField, {});
		expect(screen.getByLabelText('Departure')).toHaveTextContent('Any time');
	});

	it('formats an existing datetime-local value', () => {
		render(DateField, { value: '2026-12-12T09:30' });
		expect(screen.getByText(/Dec 12, 2026/)).toBeInTheDocument();
	});

	it('disables the time input until a date is chosen', () => {
		render(DateField, {});
		expect(screen.getByLabelText('Departure time')).toBeDisabled();
	});

	it('enables the time input for a chosen date', () => {
		render(DateField, { value: '2026-12-12T09:30' });
		expect(screen.getByLabelText('Departure time')).toBeEnabled();
	});

	it('clears the value', async () => {
		render(DateField, { value: '2026-12-12T09:30' });
		await fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
		expect(screen.getByLabelText('Departure')).toHaveTextContent('Any time');
	});

	it('loads the Cally calendar only when the dropdown opens', async () => {
		const { container } = render(DateField, {});
		expect(container.querySelector('calendar-date')).toBeNull();

		const details = container.querySelector('details')!;
		details.open = true;
		await fireEvent(details, new Event('toggle'));

		await waitFor(() => expect(container.querySelector('calendar-date')).not.toBeNull());
		expect(container.querySelector('calendar-month')).not.toBeNull();
	});
});
