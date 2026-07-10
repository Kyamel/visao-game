import { AuthError } from '$api/auth/errors';
import {
	passwordResetConfirmSchema,
	passwordResetDoneSchema,
	passwordResetRequestSchema,
	passwordResetSentSchema
} from '$api/contracts/auth';
import { defineEndpoint } from '$api/endpoint';
import { authFor } from '$lib/server/auth/request-context';
import { sendPasswordResetEmail } from '$lib/server/email/resend';

export const requestPasswordReset = defineEndpoint({
	method: 'POST',
	path: '/api/auth/password-reset/request',
	tags: ['Auth'],
	summary: 'Email a password reset link',
	request: { body: passwordResetRequestSchema },
	response: {
		schema: passwordResetSentSchema,
		description: 'Always the same answer, whether or not the account exists.'
	},

	async handler({ body, event }) {
		const { auth, env } = await authFor(event);

		let issued: Awaited<ReturnType<typeof auth.requestPasswordReset>> = null;
		try {
			issued = await auth.requestPasswordReset(body.login);
		} catch (err) {
			// A 429 here would only ever be raised for an account that exists, which
			// is exactly the fact this endpoint must not reveal. Swallow it: the
			// cooldown already did its job by not issuing a token.
			if (!(err instanceof AuthError) || err.code !== 'resend_cooldown') throw err;
		}

		if (issued) {
			try {
				await sendPasswordResetEmail({
					apiKey: env.RESEND_API_KEY,
					from: env.RESEND_FROM_EMAIL,
					baseUrl: env.APP_BASE_URL ?? event.url.origin,
					to: issued.user.email!,
					username: issued.user.username,
					token: issued.token
				});
			} catch (err) {
				console.error('[auth:password-reset-email]', err);
			}
		}

		return { sent: true as const };
	}
});

export const confirmPasswordReset = defineEndpoint({
	method: 'POST',
	path: '/api/auth/password-reset/confirm',
	tags: ['Auth'],
	summary: 'Set a new password from a reset link',
	request: { body: passwordResetConfirmSchema },
	response: {
		schema: passwordResetDoneSchema,
		description: 'Password changed; every session signed out.'
	},
	errors: { 400: 'Invalid, expired, or already used link.' },

	async handler({ body, event }) {
		const { auth } = await authFor(event);
		await auth.confirmPasswordReset(body.token, body.password);
		return { reset: true as const };
	}
});
