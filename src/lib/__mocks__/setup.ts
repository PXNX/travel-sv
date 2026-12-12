import '@testing-library/jest-dom/vitest';

// happy-dom implements most of the browser, but components touch a few APIs it
// does not provide. Keep the stubs here so every test file gets them.

if (typeof window.matchMedia !== 'function') {
	window.matchMedia = ((query: string) => ({
		matches: false,
		media: query,
		onchange: null,
		addListener: () => {},
		removeListener: () => {},
		addEventListener: () => {},
		removeEventListener: () => {},
		dispatchEvent: () => false
	})) as typeof window.matchMedia;
}

if (!globalThis.ResizeObserver) {
	globalThis.ResizeObserver = class {
		observe() {}
		unobserve() {}
		disconnect() {}
	} as unknown as typeof ResizeObserver;
}

if (!Element.prototype.scrollIntoView) {
	Element.prototype.scrollIntoView = () => {};
}

// The overlay focus trap filters focusable elements by offsetParent, which is
// always null in a headless DOM.
if (
	typeof HTMLElement !== 'undefined' &&
	!Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetParent')
) {
	Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
		configurable: true,
		get() {
			return this.parentElement;
		}
	});
}
