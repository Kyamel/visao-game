import { defineEndpoint } from '$api/endpoint';
import {
	authenticatedResponseSchema,
	loginRequestSchema,
	toPlayerPayload
} from '$api/contracts/auth';
import { authFor, deviceContextFor, setAuthCookies } from '$lib/server/auth/request-context';
import { sendNewDeviceLoginEmail } from '$lib/server/email/resend';

export const login = defineEndpoint({
	method: 'POST',
	path: '/api/auth/login',
	tags: ['Auth'],
	summary: 'Sign in with a username or email',
	request: { body: loginRequestSchema },
	response: { schema: authenticatedResponseSchema, description: 'Signed in; cookies set.' },
	errors: {
		401: 'Wrong credentials, or no such account — the same answer either way.',
		429: 'Too many failed attempts for this identifier.'
	},

	async handler({ body, event }) {
		const { auth, env } = await authFor(event);
		const device = await deviceContextFor(event);

		const { user, tokens, newDeviceAlert } = await auth.login({
			login: body.login,
			password: body.password,
			device
		});

		setAuthCookies(event, tokens);

		if (newDeviceAlert && user.email) {
			// Scheduled, not awaited: signing in must not wait on an email provider.
			event.platform?.ctx.waitUntil(
				sendNewDeviceLoginEmail({
					apiKey: env.RESEND_API_KEY,
					from: env.RESEND_FROM_EMAIL,
					baseUrl: env.APP_BASE_URL ?? event.url.origin,
					to: user.email,
					username: user.username,
					deviceLabel: device.deviceLabel,
					occurredAt: new Date().toISOString()
				}).catch((err) => console.error('[auth:new-device-email]', err))
			);
		}

		return { authenticated: true as const, player: toPlayerPayload(user) };
	}
});
