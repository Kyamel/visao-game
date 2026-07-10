import { ACCESS_COOKIE } from '$api/auth/cookies';
import { sessionResponseSchema, toPlayerPayload } from '$api/contracts/auth';
import { defineEndpoint } from '$api/endpoint';
import { authFor } from '$lib/server/auth/request-context';

export const session = defineEndpoint({
	method: 'GET',
	path: '/api/auth/session',
	tags: ['Auth'],
	summary: 'Who is signed in',
	description:
		'Answers 200 with `authenticated: false` rather than 401, so a page can ask without a token.',
	response: { schema: sessionResponseSchema, description: 'The current player, or nobody.' },

	async handler({ event }) {
		const { auth } = await authFor(event);

		const accessToken = event.cookies.get(ACCESS_COOKIE);
		const claims = accessToken ? await auth.authenticate(accessToken) : null;
		const user = claims ? await auth.loadUser(claims.sub) : null;

		return { authenticated: Boolean(user), player: user ? toPlayerPayload(user) : null };
	}
});
