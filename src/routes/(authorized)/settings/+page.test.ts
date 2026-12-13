import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import SettingsPage from './+page.svelte';
import { demoUser } from '#lib/__mocks__/fixtures';

const data = { user: demoUser, requestId: 'test' };

describe('Settings page', () => {
	it('shows the signed-in account', () => {
		render(SettingsPage, { data });
		expect(screen.getByText(demoUser.name)).toBeInTheDocument();
		expect(screen.getByText(demoUser.email)).toBeInTheDocument();
		expect(screen.getByText('A')).toBeInTheDocument();
	});

	it('links to the changelog', () => {
		render(SettingsPage, { data });
		const link = screen.getByRole('link', { name: /changelog/i });
		expect(link).toHaveAttribute('href', '/changelog');
		expect(link).toHaveTextContent('What’s new');
	});

	it('links to the privacy policy', () => {
		render(SettingsPage, { data });
		expect(screen.getByRole('link', { name: /privacy policy/i })).toHaveAttribute(
			'href',
			'/privacy-policy'
		);
	});

	it('posts the sign-out form', () => {
		const { container } = render(SettingsPage, { data });
		const form = container.querySelector('form');
		expect(form).toHaveAttribute('method', 'POST');
		expect(form).toHaveAttribute('action', '/auth/logout');
		expect(screen.getByRole('button', { name: /sign out/i })).toHaveAttribute('type', 'submit');
	});
});
