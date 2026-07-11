import { mdsvex } from 'mdsvex';
import adapterCloudflare from '@sveltejs/adapter-cloudflare';
import adapterStatic from '@sveltejs/adapter-static';

const isStandalone = process.env.STANDALONE_BUILD === '1';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		files: {
			routes: isStandalone ? 'src/routes-standalone' : 'src/routes'
		},
		// The Hono API lives outside `$lib/server` so the client can import
		// `type ApiRoutes` for the RPC client without tripping the server-only
		// import guard. Value imports still pull in `$lib/server` and fail there.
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
					pages: 'standalone-dist',
					assets: 'standalone-dist',
					fallback: null
				})
			: adapterCloudflare(),
		prerender: isStandalone
			? {
					crawl: false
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
