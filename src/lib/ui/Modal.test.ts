import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { createRawSnippet, tick } from 'svelte';
import Modal from './Modal.svelte';

const children = createRawSnippet(() => ({ render: () => '<p>content</p>' }));

afterEach(() => {
	cleanup();
	document.body.style.overflow = '';
});

const backdropOf = (container: HTMLElement) =>
	container.querySelector('.fixed.inset-0') as HTMLElement;
const dialogOf = (container: HTMLElement) =>
	container.querySelector('[role="dialog"]') as HTMLElement;

describe('Modal', () => {
	it('Escape closes only the topmost of two stacked modals', async () => {
		const onCloseFirst = vi.fn();
		const onCloseSecond = vi.fn();
		render(Modal, { open: true, title: 'First', onclose: onCloseFirst, children });
		render(Modal, { open: true, title: 'Second', onclose: onCloseSecond, children });
		await tick();

		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(onCloseSecond).toHaveBeenCalledOnce();
		expect(onCloseFirst).not.toHaveBeenCalled();

		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(onCloseFirst).toHaveBeenCalledOnce();
	});

	it('ignores Escape when not dismissible', async () => {
		const onClose = vi.fn();
		render(Modal, { open: true, title: 'Locked', dismissible: false, onclose: onClose, children });
		await tick();

		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(onClose).not.toHaveBeenCalled();
	});

	it('closes on a backdrop click but not on a click inside', async () => {
		const onClose = vi.fn();
		const { container } = render(Modal, { open: true, title: 'Pick', onclose: onClose, children });
		await tick();

		await fireEvent.click(dialogOf(container));
		expect(onClose).not.toHaveBeenCalled();

		await fireEvent.click(backdropOf(container));
		expect(onClose).toHaveBeenCalledOnce();
	});

	it('closes from the close button', async () => {
		const onClose = vi.fn();
		const { getByRole } = render(Modal, {
			open: true,
			title: 'Pick',
			onclose: onClose,
			children
		});
		await tick();

		await fireEvent.click(getByRole('button', { name: 'Close' }));
		expect(onClose).toHaveBeenCalledOnce();
	});

	it('restores body scroll after closing through the close button', async () => {
		document.body.style.overflow = 'auto';
		const { getByRole, container } = render(Modal, { open: true, title: 'Bound', children });
		await tick();
		expect(document.body.style.overflow).toBe('hidden');

		await fireEvent.click(getByRole('button', { name: 'Close' }));

		expect(container.querySelector('[role="dialog"]')).toBeNull();
		expect(document.body.style.overflow).toBe('auto');
	});

	it('locks body scroll while open and restores it on unmount', async () => {
		document.body.style.overflow = 'auto';
		const { unmount } = render(Modal, { open: true, title: 'Pick', children });
		await tick();
		expect(document.body.style.overflow).toBe('hidden');

		unmount();
		await tick();
		expect(document.body.style.overflow).toBe('auto');
	});

	it('renders nothing while closed', async () => {
		const { container } = render(Modal, { open: false, title: 'Hidden', children });
		await tick();
		expect(container.querySelector('[role="dialog"]')).toBeNull();
	});
});
