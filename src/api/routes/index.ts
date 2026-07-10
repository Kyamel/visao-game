import { OpenAPIHono } from '@hono/zod-openapi';
import type { ApiEnv } from '$api/context';
import { ApiError } from '$api/errors';
import { confirmHandler, confirmRoute } from './auth/confirm';
import {
	listDevicesHandler,
	listDevicesRoute,
	revokeDeviceHandler,
	revokeDeviceRoute
} from './auth/devices';
import { loginHandler, loginRoute } from './auth/login';
import { logoutHandler, logoutRoute } from './auth/logout';
import {
	confirmPasswordResetHandler,
	confirmPasswordResetRoute,
	requestPasswordResetHandler,
	requestPasswordResetRoute
} from './auth/password-reset';
import { refreshHandler, refreshRoute } from './auth/refresh';
import { registerHandler, registerRoute } from './auth/register';
import { sessionHandler, sessionRoute } from './auth/session';
import {
	listSessionsHandler,
	listSessionsRoute,
	revokeSessionHandler,
	revokeSessionRoute
} from './auth/sessions';
import { resendVerificationHandler, resendVerificationRoute } from './auth/verify-email';
import { listLeaderboardHandler, listLeaderboardRoute } from './leaderboard/list';

/**
 * Every endpoint is chained here. The chain's type is what powers the typed RPC
 * client (`hc<ApiRoutes>`) and what fills the OpenAPI document, so a route that
 * is not in this chain exists for nobody.
 *
 * Register concrete paths before parametric ones.
 */
export function registerRoutes(app: OpenAPIHono<ApiEnv>) {
	return app
		.openapi(registerRoute, registerHandler)
		.openapi(loginRoute, loginHandler)
		.openapi(refreshRoute, refreshHandler)
		.openapi(logoutRoute, logoutHandler)
		.openapi(sessionRoute, sessionHandler)
		.openapi(confirmRoute, confirmHandler)
		.openapi(resendVerificationRoute, resendVerificationHandler)
		.openapi(requestPasswordResetRoute, requestPasswordResetHandler)
		.openapi(confirmPasswordResetRoute, confirmPasswordResetHandler)
		.openapi(listSessionsRoute, listSessionsHandler)
		.openapi(revokeSessionRoute, revokeSessionHandler)
		.openapi(listDevicesRoute, listDevicesHandler)
		.openapi(revokeDeviceRoute, revokeDeviceHandler)
		.openapi(listLeaderboardRoute, listLeaderboardHandler);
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
