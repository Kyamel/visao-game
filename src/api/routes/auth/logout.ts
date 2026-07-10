import { createRoute } from '@hono/zod-openapi';
import type { RouteHandler } from '@hono/zod-openapi';
import type { ApiEnv } from '$api/context';
import { logoutResponseSchema } from '$api/contracts/auth';
import { clearAuthCookies, readTokens } from '$api/middleware/auth';

export const logoutRoute = createRoute({
	method: 'post',
	path: '/api/auth/logout',
	tags: ['Auth'],
	summary: 'Sign out of this device',
	responses: {
		200: {
			content: { 'application/json': { schema: logoutResponseSchema } },
			description: 'Session revoked and cookies cleared.'
		}
	}
});

export const logoutHandler: RouteHandler<typeof logoutRoute, ApiEnv> = async (c) => {
	const { refreshToken } = readTokens(c);

	// Revoking without a successor is what marks this as deliberate: the refresh
	// flow will refuse the token outright instead of treating it as a race.
	await c.var.auth.logout(refreshToken);
	clearAuthCookies(c);

	return c.json({ authenticated: false as const }, 200);
};
