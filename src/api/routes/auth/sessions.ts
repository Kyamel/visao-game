import { createRoute, z } from '@hono/zod-openapi';
import type { RouteHandler } from '@hono/zod-openapi';
import type { ApiEnv } from '$api/context';
import { errorResponseSchema } from '$api/contracts/leaderboard';
import { okSchema, sessionListSchema } from '$api/contracts/auth';
import { requirePlayer } from '$api/middleware/auth';

export const listSessionsRoute = createRoute({
	method: 'get',
	path: '/api/auth/sessions',
	tags: ['Auth'],
	summary: 'List the devices this account is signed in on',
	responses: {
		200: {
			content: { 'application/json': { schema: sessionListSchema } },
			description: 'Active sessions, newest activity first.'
		},
		401: {
			content: { 'application/json': { schema: errorResponseSchema } },
			description: 'Not signed in.'
		}
	}
});

export const listSessionsHandler: RouteHandler<typeof listSessionsRoute, ApiEnv> = async (c) => {
	const { user, claims } = await requirePlayer(c);
	const sessions = await c.var.auth.listSessions(user.id, claims.sid);

	return c.json(
		sessions.map((session) => ({
			id: session.id,
			user_agent: session.userAgent,
			created_at: session.createdAt.toISOString(),
			last_seen_at: session.lastSeenAt.toISOString(),
			expires_at: session.expiresAt.toISOString(),
			isCurrent: session.isCurrent
		})),
		200
	);
};

export const revokeSessionRoute = createRoute({
	method: 'delete',
	path: '/api/auth/sessions/{sessionId}',
	tags: ['Auth'],
	summary: 'Revoke one session',
	description:
		'Takes effect on the next access-token expiry, not immediately: access tokens are stateless.',
	request: { params: z.object({ sessionId: z.string() }) },
	responses: {
		200: { content: { 'application/json': { schema: okSchema } }, description: 'Revoked.' },
		401: {
			content: { 'application/json': { schema: errorResponseSchema } },
			description: 'Not signed in.'
		},
		404: {
			content: { 'application/json': { schema: errorResponseSchema } },
			description: 'No such session for this account.'
		}
	}
});

export const revokeSessionHandler: RouteHandler<typeof revokeSessionRoute, ApiEnv> = async (c) => {
	const { user } = await requirePlayer(c);
	await c.var.auth.revokeSession(user.id, c.req.valid('param').sessionId);
	return c.json({ ok: true as const }, 200);
};
