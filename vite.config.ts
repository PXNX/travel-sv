import adapterVercel from '@sveltejs/adapter-vercel';
import adapterBun from '@sveltejs/adapter-bun';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import Icons from 'unplugin-icons/vite';

// SvelteKit 3 reads its configuration from the plugin below instead of
// svelte.config.js. PWA: SvelteKit's built-in service worker
// (src/service-worker.js) plus the static web manifest; @vite-pwa/sveltekit was
// removed because it duplicated the service worker and needed Node APIs Bun
// does not provide.
export default defineConfig({
	plugins: [
		sveltekit({
			adapter: process.env.VERCEL
				? adapterVercel({ runtime: 'bun1.x' })
				: adapterBun({ buildOptions: { compile: { aot: true } } }),
			preprocess: [vitePreprocess()],
			compilerOptions: {
				runes: true
			}
		}),
		tailwindcss(),
		Icons({
			compiler: 'svelte',
			// Fail loudly on a missing icon set instead of silently installing
			// packages mid-build (slow and impossible in CI/offline).
			autoInstall: false
		})
	],

	server: {
		allowedHosts: true,
		port: 3021,
		watch: {
			ignored: (path) =>
				/[\\/](node_modules|\.git|build|dist|\.vercel)[\\/]/.test(path) ||
				(path.includes('.svelte-kit') && !path.includes('paraglide'))
		}
	},

	// Ship the newest syntax the runtime supports instead of downleveling to a
	// baseline browser set; the app is a modern PWA with a service worker.
	build: {
		target: 'esnext'
	},

	// Testing Library ships legacy-mode Svelte components. Pre-bundling them
	// during `vite dev` fails because the app compiles in runes mode, so keep
	// the test-only packages out of dependency optimization.
	optimizeDeps: {
		exclude: [
			'@testing-library/svelte',
			'@testing-library/svelte-core',
			'@testing-library/jest-dom'
		]
	}
});
