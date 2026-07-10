import { REFRESH_COOKIE } from '$api/auth/cookies';
import { logoutResponseSchema } from '$api/contracts/auth';
import { defineEndpoint } from '$api/endpoint';
import { authFor, clearAuthCookies } from '$lib/server/auth/request-context';

export const logout = defineEndpoint({
	method: 'POST',
	path: '/api/auth/logout',
	tags: ['Auth'],
	summary: 'Sign out of this device',
	response: { schema: logoutResponseSchema, description: 'Session revoked, cookies cleared.' },

	async handler({ event }) {
		const { auth } = await authFor(event);

		// Revoking without a successor is what marks this as deliberate: the
		// refresh flow refuses the token outright instead of treating it as a race.
		await auth.logout(event.cookies.get(REFRESH_COOKIE) ?? null);
		clearAuthCookies(event);

		return { authenticated: false as const };
	}
});
