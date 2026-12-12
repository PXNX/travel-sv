import adapter from '@sveltejs/adapter-auto';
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
			adapter: adapter(),
			preprocess: [vitePreprocess()],
			compilerOptions: {
				runes: true
			}
		}),
		tailwindcss(),
		Icons({
			compiler: 'svelte',
			autoInstall: true
		})
	],

	server: {
		allowedHosts: true,
		port: 3021
	}
});
