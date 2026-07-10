import { error } from '@sveltejs/kit';
import { REFRESH_COOKIE } from '$api/auth/cookies';
import { authenticatedResponseSchema, toPlayerPayload } from '$api/contracts/auth';
import { defineEndpoint } from '$api/endpoint';
import {
	authFor,
	clearAuthCookies,
	deviceContextFor,
	setAuthCookies
} from '$lib/server/auth/request-context';

export const refresh = defineEndpoint({
	method: 'POST',
	path: '/api/auth/refresh',
	tags: ['Auth'],
	summary: 'Rotate the refresh token and mint a new access token',
	response: { schema: authenticatedResponseSchema, description: 'New cookies set.' },
	errors: { 401: 'Missing, expired, revoked, or reused refresh token.' },

	async handler({ event }) {
		const refreshToken = event.cookies.get(REFRESH_COOKIE);
		if (!refreshToken) throw error(401, 'Sessao invalida.');

		const { auth } = await authFor(event);

		try {
			const { user, tokens } = await auth.refresh(refreshToken, await deviceContextFor(event));
			setAuthCookies(event, tokens);
			return { authenticated: true as const, player: toPlayerPayload(user) };
		} catch (err) {
			// The cookies are useless now; leaving them would make the client retry.
			clearAuthCookies(event);
			throw err;
		}
	}
});
