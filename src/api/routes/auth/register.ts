import { defineEndpoint } from '$api/endpoint';
import {
	registerRequestSchema,
	registerResponseSchema,
	toPlayerPayload
} from '$api/contracts/auth';
import { authFor, deviceContextFor, setAuthCookies } from '$lib/server/auth/request-context';
import { sendVerificationEmail } from '$lib/server/email/resend';

export const register = defineEndpoint({
	method: 'POST',
	path: '/api/auth/register',
	tags: ['Auth'],
	summary: 'Create an account and sign in',
	request: { body: registerRequestSchema },
	response: { schema: registerResponseSchema, description: 'Account created; cookies set.' },
	errors: { 409: 'Username or email already taken.' },

	async handler({ body, event }) {
		const { auth, env } = await authFor(event);

		const { user, tokens, verificationToken } = await auth.register({
			username: body.username,
			email: body.email,
			password: body.password,
			profile: { course: body.course, institutional: false },
			device: await deviceContextFor(event)
		});

		setAuthCookies(event, tokens);

		// The account exists either way; a bounced email must not undo it.
		let verificationEmailSent = true;
		try {
			await sendVerificationEmail({
				apiKey: env.RESEND_API_KEY,
				from: env.RESEND_FROM_EMAIL,
				baseUrl: env.APP_BASE_URL ?? event.url.origin,
				to: body.email.trim(),
				username: body.username.trim(),
				token: verificationToken
			});
		} catch (err) {
			verificationEmailSent = false;
			console.error('[auth:register:verification-email]', err);
		}

		return { authenticated: true as const, player: toPlayerPayload(user), verificationEmailSent };
	}
});
