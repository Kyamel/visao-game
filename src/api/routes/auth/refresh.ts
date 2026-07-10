import { createRoute } from '@hono/zod-openapi';
import type { RouteHandler } from '@hono/zod-openapi';
import { AuthError } from '$api/auth/errors';
import type { ApiEnv } from '$api/context';
import { errorResponseSchema } from '$api/contracts/leaderboard';
import { refreshResponseSchema, toPlayerPayload } from '$api/contracts/auth';
import {
	applyAuthCookies,
	clearAuthCookies,
	deviceContext,
	readTokens
} from '$api/middleware/auth';

export const refreshRoute = createRoute({
	method: 'post',
	path: '/api/auth/refresh',
	tags: ['Auth'],
	summary: 'Rotate the refresh token and mint a new access token',
	responses: {
		200: {
			content: { 'application/json': { schema: refreshResponseSchema } },
			description: 'New cookies set.'
		},
		401: {
			content: { 'application/json': { schema: errorResponseSchema } },
			description: 'Missing, expired, revoked, or reused refresh token.'
		}
	}
});

export const refreshHandler: RouteHandler<typeof refreshRoute, ApiEnv> = async (c) => {
	const { refreshToken } = readTokens(c);
	if (!refreshToken) throw new AuthError(401, 'Sessao invalida.', 'invalid_session');

	try {
		const { user, tokens } = await c.var.auth.refresh(refreshToken, await deviceContext(c));
		applyAuthCookies(c, tokens);
		return c.json({ authenticated: true as const, player: toPlayerPayload(user) }, 200);
	} catch (err) {
		// The cookies are useless now; leaving them would make the client retry.
		clearAuthCookies(c);
		throw err;
	}
};
