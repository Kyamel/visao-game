import { mdsvex } from 'mdsvex';
import adapterCloudflare from '@sveltejs/adapter-cloudflare';
import adapterStatic from '@sveltejs/adapter-static';

const isStandalone = process.env.STANDALONE_BUILD === '1';
const deployTarget = process.env.DEPLOY_TARGET ?? 'cloudflare';
const isNodeDeploy = !isStandalone && deployTarget === 'node';

async function resolveAdapter() {
	if (isStandalone) {
		return adapterStatic({
			pages: 'standalone-dist',
			assets: 'standalone-dist',
			fallback: null
		});
	}

	if (isNodeDeploy) {
		const { default: adapterNode } = await import('@sveltejs/adapter-node');

		return adapterNode({
			out: 'build',
			precompress: false
		});
	}

	return adapterCloudflare();
}

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		files: {
			routes: isStandalone ? 'src/routes-standalone' : 'src/routes'
		},
		adapter: await resolveAdapter(),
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
