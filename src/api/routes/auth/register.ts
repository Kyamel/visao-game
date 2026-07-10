import { createRoute } from '@hono/zod-openapi';
import type { RouteHandler } from '@hono/zod-openapi';
import type { ApiEnv } from '$api/context';
import { errorResponseSchema } from '$api/contracts/leaderboard';
import {
	registerRequestSchema,
	registerResponseSchema,
	toPlayerPayload
} from '$api/contracts/auth';
import { applyAuthCookies, deviceContext } from '$api/middleware/auth';
import { sendVerificationEmail } from '$lib/server/email/resend';

export const registerRoute = createRoute({
	method: 'post',
	path: '/api/auth/register',
	tags: ['Auth'],
	summary: 'Create an account and sign in',
	request: { body: { content: { 'application/json': { schema: registerRequestSchema } } } },
	responses: {
		200: {
			content: { 'application/json': { schema: registerResponseSchema } },
			description: 'Account created; session cookies set.'
		},
		409: {
			content: { 'application/json': { schema: errorResponseSchema } },
			description: 'Username or email already taken.'
		}
	}
});

export const registerHandler: RouteHandler<typeof registerRoute, ApiEnv> = async (c) => {
	const body = c.req.valid('json');

	const { user, tokens, verificationToken } = await c.var.auth.register({
		username: body.username,
		email: body.email,
		password: body.password,
		profile: { course: body.course, institutional: false },
		device: await deviceContext(c)
	});

	applyAuthCookies(c, tokens);

	// The account exists either way; a bounced email must not undo it.
	let verificationEmailSent = true;
	try {
		await sendVerificationEmail({
			apiKey: c.env.env.RESEND_API_KEY,
			from: c.env.env.RESEND_FROM_EMAIL,
			baseUrl: c.env.env.APP_BASE_URL ?? new URL(c.req.url).origin,
			to: body.email.trim(),
			username: body.username.trim(),
			token: verificationToken
		});
	} catch (err) {
		verificationEmailSent = false;
		console.error('[auth:register:verification-email]', err);
	}

	return c.json(
		{ authenticated: true as const, player: toPlayerPayload(user), verificationEmailSent },
		200
	);
};
