// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces

declare global {
	namespace App {
		interface Locals {
			requestId: string;
			user: {
				id: string;
				email: string;
				name: string;
				isAdmin: boolean;
			} | null;
			session: {
				id: string;
				expiresAt: Date;
			} | null;
		}
		interface Error {
			requestId?: string;
			/** Safe, non-sensitive category of the failure for the user-facing error page. */
			hint?: string;
		}
	}

	/** Cally web components used by DateField (daisyUI calendar skin). */
	namespace svelteHTML {
		interface IntrinsicElements {
			'calendar-date': import('svelte/elements').HTMLAttributes<HTMLElement> & {
				value?: string;
				months?: number;
				min?: string;
				max?: string;
				onchange?: (event: Event) => void;
			};
			'calendar-month': import('svelte/elements').HTMLAttributes<HTMLElement> & {
				offset?: number;
			};
		}
	}
}

export {};
