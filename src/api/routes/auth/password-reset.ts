import { createRoute } from '@hono/zod-openapi';
import type { RouteHandler } from '@hono/zod-openapi';
import { AuthError } from '$api/auth/errors';
import type { ApiEnv } from '$api/context';
import { errorResponseSchema } from '$api/contracts/leaderboard';
import {
	passwordResetConfirmSchema,
	passwordResetDoneSchema,
	passwordResetRequestSchema,
	passwordResetSentSchema
} from '$api/contracts/auth';
import { sendPasswordResetEmail } from '$lib/server/email/resend';

export const requestPasswordResetRoute = createRoute({
	method: 'post',
	path: '/api/auth/password-reset/request',
	tags: ['Auth'],
	summary: 'Email a password reset link',
	request: {
		body: { content: { 'application/json': { schema: passwordResetRequestSchema } } }
	},
	responses: {
		200: {
			content: { 'application/json': { schema: passwordResetSentSchema } },
			description: 'Always answers the same, whether or not the account exists.'
		}
	}
});

export const requestPasswordResetHandler: RouteHandler<
	typeof requestPasswordResetRoute,
	ApiEnv
> = async (c) => {
	const { login } = c.req.valid('json');

	let issued: Awaited<ReturnType<typeof c.var.auth.requestPasswordReset>> = null;
	try {
		issued = await c.var.auth.requestPasswordReset(login);
	} catch (err) {
		// A 429 here would only ever be raised for an account that exists, which
		// is exactly the fact this endpoint must not reveal. Swallow it: the
		// cooldown already did its job by not issuing a token.
		if (!(err instanceof AuthError) || err.code !== 'resend_cooldown') throw err;
	}

	if (issued) {
		try {
			await sendPasswordResetEmail({
				apiKey: c.env.env.RESEND_API_KEY,
				from: c.env.env.RESEND_FROM_EMAIL,
				baseUrl: c.env.env.APP_BASE_URL ?? new URL(c.req.url).origin,
				to: issued.user.email!,
				username: issued.user.username,
				token: issued.token
			});
		} catch (err) {
			console.error('[auth:password-reset-email]', err);
		}
	}

	return c.json({ sent: true as const }, 200);
};

export const confirmPasswordResetRoute = createRoute({
	method: 'post',
	path: '/api/auth/password-reset/confirm',
	tags: ['Auth'],
	summary: 'Set a new password from a reset link',
	request: {
		body: { content: { 'application/json': { schema: passwordResetConfirmSchema } } }
	},
	responses: {
		200: {
			content: { 'application/json': { schema: passwordResetDoneSchema } },
			description: 'Password changed; every session signed out.'
		},
		400: {
			content: { 'application/json': { schema: errorResponseSchema } },
			description: 'Invalid, expired, or already used link.'
		}
	}
});

export const confirmPasswordResetHandler: RouteHandler<
	typeof confirmPasswordResetRoute,
	ApiEnv
> = async (c) => {
	const { token, password } = c.req.valid('json');
	await c.var.auth.confirmPasswordReset(token, password);
	return c.json({ reset: true as const }, 200);
};
