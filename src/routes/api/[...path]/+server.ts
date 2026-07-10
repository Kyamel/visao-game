import { api } from '$api/app';
import { getPlatformEnv } from '$lib/server/env';
import type { RequestHandler } from './$types';

/**
 * Delegates to the Hono API.
 *
 * SvelteKit prefers a concrete route over a rest parameter, so any endpoint that
 * still has its own `+server.ts` keeps handling itself. Deleting that file is
 * what migrates it here — one route at a time.
 */
export const fallback: RequestHandler = async ({ request, locals, platform, getClientAddress }) =>
	api.fetch(request, {
		db: locals.db,
		player: locals.player,
		clientIp: getClientAddress(),
		env: await getPlatformEnv(platform),
		// `platform` is undefined under `vite dev`, where nothing keeps the
		// process alive anyway, so the promise just runs unattended.
		waitUntil: (promise: Promise<unknown>) =>
			platform?.ctx?.waitUntil?.(promise) ?? void promise.catch(() => {})
	});
