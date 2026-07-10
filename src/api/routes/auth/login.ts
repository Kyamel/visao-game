import { createRoute } from '@hono/zod-openapi';
import type { RouteHandler } from '@hono/zod-openapi';
import type { ApiEnv } from '$api/context';
import { errorResponseSchema } from '$api/contracts/leaderboard';
import {
	authenticatedResponseSchema,
	loginRequestSchema,
	toPlayerPayload
} from '$api/contracts/auth';
import { applyAuthCookies, deviceContext } from '$api/middleware/auth';
import { sendNewDeviceLoginEmail } from '$lib/server/email/resend';

export const loginRoute = createRoute({
	method: 'post',
	path: '/api/auth/login',
	tags: ['Auth'],
	summary: 'Sign in with a username or email',
	request: { body: { content: { 'application/json': { schema: loginRequestSchema } } } },
	responses: {
		200: {
			content: { 'application/json': { schema: authenticatedResponseSchema } },
			description: 'Signed in; session cookies set.'
		},
		401: {
			content: { 'application/json': { schema: errorResponseSchema } },
			description: 'Wrong credentials, or no such account — the same answer either way.'
		},
		429: {
			content: { 'application/json': { schema: errorResponseSchema } },
			description: 'Too many failed attempts for this identifier.'
		}
	}
});

export const loginHandler: RouteHandler<typeof loginRoute, ApiEnv> = async (c) => {
	const body = c.req.valid('json');
	const device = await deviceContext(c);

	const { user, tokens, newDeviceAlert } = await c.var.auth.login({
		login: body.login,
		password: body.password,
		device
	});

	applyAuthCookies(c, tokens);

	if (newDeviceAlert && user.email) {
		// Scheduled, not awaited: the sign-in must not wait on an email provider.
		c.env.waitUntil(
			sendNewDeviceLoginEmail({
				apiKey: c.env.env.RESEND_API_KEY,
				from: c.env.env.RESEND_FROM_EMAIL,
				baseUrl: c.env.env.APP_BASE_URL ?? new URL(c.req.url).origin,
				to: user.email,
				username: user.username,
				deviceLabel: device.deviceLabel,
				occurredAt: new Date().toISOString()
			}).catch((err) => console.error('[auth:new-device-email]', err))
		);
	}

	return c.json({ authenticated: true as const, player: toPlayerPayload(user) }, 200);
};
