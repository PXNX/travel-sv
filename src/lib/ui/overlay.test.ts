import { describe, it, expect, beforeEach } from 'vitest';
import { focusTrap, isTopOverlay, registerOverlay, unregisterOverlay } from './overlay';

beforeEach(() => {
	document.body.innerHTML = '';
	document.body.style.overflow = '';
});

describe('overlay stack', () => {
	it('locks body scroll for the first overlay and restores it after the last', () => {
		document.body.style.overflow = 'auto';
		const outer = Symbol('outer');
		registerOverlay(outer);
		expect(document.body.style.overflow).toBe('hidden');
		unregisterOverlay(outer);
		expect(document.body.style.overflow).toBe('auto');
	});

	it('reference counts nested overlays', () => {
		const outer = Symbol('outer');
		const inner = Symbol('inner');
		registerOverlay(outer);
		registerOverlay(inner);
		unregisterOverlay(inner);
		expect(document.body.style.overflow).toBe('hidden');
		unregisterOverlay(outer);
		expect(document.body.style.overflow).toBe('');
	});

	it('ignores duplicate registration and unknown ids', () => {
		const id = Symbol('id');
		registerOverlay(id);
		registerOverlay(id);
		unregisterOverlay(id);
		expect(document.body.style.overflow).toBe('');
		expect(() => unregisterOverlay(id)).not.toThrow();
	});

	it('knows only the topmost overlay owns Escape', () => {
		const outer = Symbol('outer');
		const inner = Symbol('inner');
		registerOverlay(outer);
		expect(isTopOverlay(outer)).toBe(true);
		registerOverlay(inner);
		expect(isTopOverlay(outer)).toBe(false);
		expect(isTopOverlay(inner)).toBe(true);
		unregisterOverlay(inner);
		expect(isTopOverlay(outer)).toBe(true);
		unregisterOverlay(outer);
		expect(isTopOverlay(outer)).toBe(false);
	});
});

describe('focusTrap', () => {
	function setup() {
		const outside = document.createElement('button');
		outside.textContent = 'outside';
		const container = document.createElement('div');
		container.tabIndex = -1;
		const first = document.createElement('button');
		first.textContent = 'first';
		const last = document.createElement('button');
		last.textContent = 'last';
		container.append(first, last);
		document.body.append(outside, container);
		outside.focus();
		return { outside, container, first, last };
	}

	it('moves focus into the overlay and restores it on destroy', () => {
		const { outside, container } = setup();
		const trap = focusTrap(container);
		expect(document.activeElement).toBe(container);
		trap.destroy();
		expect(document.activeElement).toBe(outside);
	});

	it('wraps Tab from the last focusable element to the first', () => {
		const { container, first, last } = setup();
		const trap = focusTrap(container);
		last.focus();
		const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
		container.dispatchEvent(event);
		expect(event.defaultPrevented).toBe(true);
		expect(document.activeElement).toBe(first);
		trap.destroy();
	});

	it('wraps Shift+Tab from the first focusable element to the last', () => {
		const { container, first, last } = setup();
		const trap = focusTrap(container);
		first.focus();
		const event = new KeyboardEvent('keydown', {
			key: 'Tab',
			shiftKey: true,
			bubbles: true,
			cancelable: true
		});
		container.dispatchEvent(event);
		expect(event.defaultPrevented).toBe(true);
		expect(document.activeElement).toBe(last);
		trap.destroy();
	});

	it('leaves other keys alone', () => {
		const { container } = setup();
		const trap = focusTrap(container);
		const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
		container.dispatchEvent(event);
		expect(event.defaultPrevented).toBe(false);
		trap.destroy();
	});
});
