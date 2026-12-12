import { vi } from 'vitest';

/** Mock of `$app/navigation` for component tests. */

type Goto = (url: string | URL, opts?: Record<string, unknown>) => Promise<void>;
type Invalidate = (url: string | URL) => Promise<void>;
type PreloadData = (url: string | URL) => Promise<{ type: 'loaded'; status: number }>;
type PushState = (url: string | URL, state: Record<string, unknown>) => void;
type NavigationHook = (fn: unknown) => void;

export const goto = vi.fn<Goto>(async () => {});
export const invalidate = vi.fn<Invalidate>(async () => {});
export const invalidateAll = vi.fn<() => Promise<void>>(async () => {});
export const preloadData = vi.fn<PreloadData>(async () => ({ type: 'loaded', status: 200 }));
export const preloadCode = vi.fn<(...urls: string[]) => Promise<void>>(async () => {});
export const pushState = vi.fn<PushState>(() => {});
export const replaceState = vi.fn<PushState>(() => {});
export const beforeNavigate = vi.fn<NavigationHook>(() => {});
export const afterNavigate = vi.fn<NavigationHook>(() => {});
export const onNavigate = vi.fn<NavigationHook>(() => {});

export function resetNavigationMocks() {
	for (const fn of [
		goto,
		invalidate,
		invalidateAll,
		preloadData,
		preloadCode,
		pushState,
		replaceState
	]) {
		fn.mockClear();
	}
}
