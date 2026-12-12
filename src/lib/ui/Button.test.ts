import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import Button from './Button.svelte';

const text = (value: string) =>
	createRawSnippet(() => ({
		render: () => `<span>${value}</span>`
	}));

describe('Button', () => {
	it('renders a native button with type=button by default', () => {
		render(Button, { children: text('Plan') });
		const button = screen.getByRole('button', { name: 'Plan' });
		expect(button.tagName).toBe('BUTTON');
		expect(button).toHaveAttribute('type', 'button');
	});

	it('honours the requested type', () => {
		render(Button, { type: 'submit', children: text('Save') });
		expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('type', 'submit');
	});

	it('renders a link when href is set', () => {
		render(Button, { href: '/journeys/1', children: text('Open') });
		const link = screen.getByRole('link', { name: 'Open' });
		expect(link).toHaveAttribute('href', '/journeys/1');
	});

	it('calls onclick', async () => {
		const onclick = vi.fn();
		render(Button, { onclick, children: text('Go') });
		await fireEvent.click(screen.getByRole('button', { name: 'Go' }));
		expect(onclick).toHaveBeenCalledOnce();
	});

	it('disables the button while loading and shows a spinner', () => {
		render(Button, { loading: true, children: text('Saving') });
		const button = screen.getByRole('button', { name: 'Saving' });
		expect(button).toBeDisabled();
		expect(button.querySelector('.loading')).not.toBeNull();
	});

	it('marks a loading link as disabled without removing it', () => {
		render(Button, { href: '/x', loading: true, children: text('Link') });
		const link = screen.getByRole('link', { name: 'Link' });
		expect(link).toHaveAttribute('aria-disabled', 'true');
		expect(link).toHaveClass('btn-disabled');
	});

	it('applies block and size classes', () => {
		render(Button, { block: true, size: 'lg', children: text('Wide') });
		const button = screen.getByRole('button', { name: 'Wide' });
		expect(button).toHaveClass('btn-block');
		expect(button).toHaveClass('btn-lg');
	});
});
