import { mdsvex } from 'mdsvex';
import adapterCloudflare from '@sveltejs/adapter-cloudflare';
import adapterStatic from '@sveltejs/adapter-static';

const isStandalone = process.env.STANDALONE_BUILD === '1';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		alias: {
			$api: 'src/api',
			$assets: 'src/assets',
			// Workspace packages resolved to source: the alias makes Vite treat them
			// as first-party TS, sidestepping the node_modules-transform dance. The
			// package.json still gives the boundary and the `file:` consumption story.
			'fairplay-core': 'packages/fairplay-core/src',
			'visao-engine': 'packages/visao-engine/src'
		},
		adapter: isStandalone
			? adapterStatic({
					pages: 'game-dist',
					assets: 'game-dist',
					fallback: null,
					strict: false
				})
			: adapterCloudflare(),
		prerender: isStandalone
			? {
					crawl: false,
					entries: ['/game']
				}
			: undefined,
		paths: isStandalone
			? {
					relative: true
				}
			: undefined
	},
	preprocess: [mdsvex()],
	extensions: ['.svelte', '.svx']
};

export default config;
