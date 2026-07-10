import { dev } from '$app/environment';

type PlatformEnv = App.Platform['env'];

let devEnvPromise: Promise<PlatformEnv> | undefined;

/**
 * The Worker bindings and secrets for this request.
 *
 * Under `vite dev` SvelteKit does not populate `event.platform`, so anything
 * reading `platform.env` directly gets `undefined` — which is why the old
 * register route answered 500 locally unless run through `wrangler dev`.
 * Here the same Miniflare proxy that `createDb` uses supplies them, and it
 * loads `.dev.vars` too.
 */
export async function getPlatformEnv(platform?: App.Platform): Promise<PlatformEnv> {
	if (platform?.env) return platform.env;

	if (dev) {
		devEnvPromise ??= import('wrangler')
			.then(({ getPlatformProxy }) =>
				getPlatformProxy<PlatformEnv>({ configPath: 'wrangler.jsonc', persist: true })
			)
			.then((proxy) => proxy.env);
		return devEnvPromise;
	}

	throw new Error('Worker platform env is unavailable.');
}
