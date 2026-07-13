import { mdsvex } from 'mdsvex';
import adapterCloudflare from '@sveltejs/adapter-cloudflare';
import adapterStatic from '@sveltejs/adapter-static';

const isOnlyGame = process.env.ONLY_GAME_BUILD === '1';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		alias: {
			$api: 'src/api',
			$assets: 'src/assets',
			// Workspace packages resolved to source: the alias makes Vite treat them
			// as first-party TS, sidestepping the node_modules-transform dance. The
			// package.json still gives the boundary and the `file:` consumption story.
			'@visao/game': 'packages/visao-game/src',
			'fairplay-core': 'packages/fairplay-core/src',
			'visao-engine': 'packages/visao-engine/src'
		},
		adapter: isOnlyGame
			? adapterStatic({
					pages: 'game-dist',
					assets: 'game-dist',
					fallback: null,
					strict: false
				})
			: adapterCloudflare(),
		prerender: isOnlyGame
			? {
					crawl: false,
					entries: ['/game']
				}
			: undefined,
		paths: isOnlyGame
			? {
					relative: true
				}
			: undefined
	},
	preprocess: [mdsvex()],
	extensions: ['.svelte', '.svx']
};

export default config;
