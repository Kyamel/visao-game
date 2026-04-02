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
		adapter: isStandalone
			? adapterStatic({
					pages: 'standalone-dist',
					assets: 'standalone-dist',
					fallback: null
				})
			: adapterCloudflare(),
		prerender: isStandalone
			? {
					entries: ['/game'],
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
