import { verificationResendSchema } from '$api/contracts/auth';
import { defineEndpoint } from '$api/endpoint';
import { authFor, requirePlayer } from '$lib/server/auth/request-context';
import { sendVerificationEmail } from '$lib/server/email/resend';

export const resendVerification = defineEndpoint({
	method: 'POST',
	path: '/api/auth/verify-email',
	tags: ['Auth'],
	summary: 'Send the verification link again',
	response: { schema: verificationResendSchema, description: 'Sent, or already verified.' },
	errors: { 401: 'Not signed in.', 429: 'Asked again too soon.' },

	async handler({ event }) {
		const { auth, env } = await authFor(event);
		const { user } = await requirePlayer(event, auth);

		const issued = await auth.requestEmailVerification(user.id);
		if (!issued) return { sent: false, alreadyVerified: true };

		let sent = true;
		try {
			await sendVerificationEmail({
				apiKey: env.RESEND_API_KEY,
				from: env.RESEND_FROM_EMAIL,
				baseUrl: env.APP_BASE_URL ?? event.url.origin,
				to: issued.user.email!,
				username: issued.user.username,
				token: issued.token
			});
		} catch (err) {
			sent = false;
			console.error('[auth:verify-email]', err);
		}

		return { sent, alreadyVerified: false };
	}
});
