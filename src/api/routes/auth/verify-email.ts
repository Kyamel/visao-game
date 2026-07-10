import { createRoute } from '@hono/zod-openapi';
import type { RouteHandler } from '@hono/zod-openapi';
import type { ApiEnv } from '$api/context';
import { errorResponseSchema } from '$api/contracts/leaderboard';
import { verificationResendSchema } from '$api/contracts/auth';
import { requirePlayer } from '$api/middleware/auth';
import { sendVerificationEmail } from '$lib/server/email/resend';

export const resendVerificationRoute = createRoute({
	method: 'post',
	path: '/api/auth/verify-email',
	tags: ['Auth'],
	summary: 'Send the verification link again',
	responses: {
		200: {
			content: { 'application/json': { schema: verificationResendSchema } },
			description: 'Sent, or already verified.'
		},
		401: {
			content: { 'application/json': { schema: errorResponseSchema } },
			description: 'Not signed in.'
		},
		429: {
			content: { 'application/json': { schema: errorResponseSchema } },
			description: 'Asked again too soon.'
		}
	}
});

export const resendVerificationHandler: RouteHandler<
	typeof resendVerificationRoute,
	ApiEnv
> = async (c) => {
	const { user } = await requirePlayer(c);

	const issued = await c.var.auth.requestEmailVerification(user.id);
	if (!issued) return c.json({ sent: false, alreadyVerified: true }, 200);

	let sent = true;
	try {
		await sendVerificationEmail({
			apiKey: c.env.env.RESEND_API_KEY,
			from: c.env.env.RESEND_FROM_EMAIL,
			baseUrl: c.env.env.APP_BASE_URL ?? new URL(c.req.url).origin,
			to: issued.user.email!,
			username: issued.user.username,
			token: issued.token
		});
	} catch (err) {
		sent = false;
		console.error('[auth:verify-email]', err);
	}

	return c.json({ sent, alreadyVerified: false }, 200);
};
