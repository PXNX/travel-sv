import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import Icons from 'unplugin-icons/vite';

export default defineConfig({
	plugins: [svelte(), Icons({ compiler: 'svelte' })],
	// Make Svelte resolve its browser build in component tests.
	resolve: { conditions: ['browser'] },
	test: {
		include: ['src/**/*.{test,spec}.{js,ts}'],
		// happy-dom works under Bun; jsdom 31 needs undici internals Bun lacks.
		environment: 'happy-dom',
		globals: true,
		setupFiles: ['./src/lib/__mocks__/setup.ts'],
		alias: {
			'#lib': '/src/lib',
			'$app/env': '/src/lib/__mocks__/env.ts',
			'$app/forms': '/src/lib/__mocks__/forms.ts',
			'$app/navigation': '/src/lib/__mocks__/navigation.ts',
			'$app/state': '/src/lib/__mocks__/state.svelte.ts',
			'$app/stores': '/src/lib/__mocks__/stores.ts'
		}
	}
});
