import { OpenAPIHono } from '@hono/zod-openapi';
import type { ApiEnv } from '$api/context';
import { ApiError } from '$api/errors';
import { listLeaderboardHandler, listLeaderboardRoute } from './leaderboard/list';

/**
 * Every endpoint is chained here. The chain's type is what powers the typed RPC
 * client (`hc<ApiRoutes>`) and what fills the OpenAPI document, so a route that
 * is not in this chain exists for nobody.
 *
 * Register concrete paths before parametric ones.
 */
export function registerRoutes(app: OpenAPIHono<ApiEnv>) {
	return app.openapi(listLeaderboardRoute, listLeaderboardHandler);
}

export type ApiRoutes = ReturnType<typeof registerRoutes>;

export function createRouter() {
	return new OpenAPIHono<ApiEnv>({
		// Zod rejections become the same `{ message }` body the SvelteKit routes
		// returned for `error(400, 'Invalid input')`.
		defaultHook: (result) => {
			if (!result.success) throw new ApiError(400, 'Invalid input');
		}
	});
}
