import { createRoute } from '@hono/zod-openapi';
import type { RouteHandler } from '@hono/zod-openapi';
import type { ApiEnv } from '$api/context';
import { sessionResponseSchema, toPlayerPayload } from '$api/contracts/auth';
import { readTokens } from '$api/middleware/auth';

export const sessionRoute = createRoute({
	method: 'get',
	path: '/api/auth/session',
	tags: ['Auth'],
	summary: 'Who is signed in',
	responses: {
		200: {
			content: { 'application/json': { schema: sessionResponseSchema } },
			description: 'The current player, or nobody.'
		}
	}
});

export const sessionHandler: RouteHandler<typeof sessionRoute, ApiEnv> = async (c) => {
	const { accessToken } = readTokens(c);
	const claims = accessToken ? await c.var.auth.authenticate(accessToken) : null;
	const user = claims ? await c.var.auth.loadUser(claims.sub) : null;

	return c.json({ authenticated: Boolean(user), player: user ? toPlayerPayload(user) : null }, 200);
};
