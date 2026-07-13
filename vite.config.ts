import { paraglideVitePlugin } from '@inlang/paraglide-js';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import { sveltekit } from '@sveltejs/kit/vite';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const pkg = JSON.parse(readFileSync(resolve('./package.json'), 'utf-8'));
const isOnlyGameBuild = process.env.ONLY_GAME_BUILD === '1';

export default defineConfig({
	server: {
		host: '0.0.0.0',
		allowedHosts: ['compaq.taild281b3.ts.net'],
		fs: {
			allow: [resolve('.')]
		}
	},
	build: {
		rollupOptions: {
			output: {
				manualChunks(id) {
					if (!id.includes('node_modules')) return;
					if (id.includes('/node_modules/phaser/')) return 'phaser';
					if (id.includes('/node_modules/svelte/') || id.includes('/node_modules/@sveltejs/')) {
						return 'svelte-vendor';
					}
					if (
						!isOnlyGameBuild &&
						(id.includes('/node_modules/@inlang/') ||
							id.includes('/node_modules/zod/') ||
							id.includes('/node_modules/devalue/'))
					) {
						return 'app-vendor';
					}
				}
			}
		}
	},
	define: {
		__APP_VERSION__: JSON.stringify(pkg.version)
	},
	plugins: [
		tailwindcss(),
		sveltekit(),
		paraglideVitePlugin({ project: './project.inlang', outdir: './src/lib/paraglide' })
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'client',
					browser: {
						enabled: true,
						provider: playwright(),
						instances: [{ browser: 'chromium', headless: true }]
					},
					include: ['src/**/*.svelte.{test,spec}.{js,ts}'],
					exclude: ['src/lib/server/**']
				}
			},

			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					// Engine and fairplay specs live in their packages; they are pure
					// logic and belong to the same node pool.
					include: ['src/**/*.{test,spec}.{js,ts}', 'packages/**/*.{test,spec}.{js,ts}'],
					// Integration specs need the Workers runtime and a real D1 binding,
					// so they run in their own pool (see vitest.integration.config.ts).
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}', 'src/**/*.integration.spec.ts']
				}
			},

			'./vitest.integration.config.ts'
		]
	}
});
