import { okSchema, sessionIdParamSchema, sessionListSchema } from '$api/contracts/auth';
import { defineEndpoint } from '$api/endpoint';
import { authFor, requirePlayer } from '$lib/server/auth/request-context';

export const listSessions = defineEndpoint({
	method: 'GET',
	path: '/api/auth/sessions',
	tags: ['Auth'],
	summary: 'List the devices this account is signed in on',
	response: { schema: sessionListSchema, description: 'Active sessions, newest activity first.' },
	errors: { 401: 'Not signed in.' },

	async handler({ event }) {
		const { auth } = await authFor(event);
		const { user, sessionId } = await requirePlayer(event, auth);

		const sessions = await auth.listSessions(user.id, sessionId);
		return sessions.map((session) => ({
			id: session.id,
			user_agent: session.userAgent,
			created_at: session.createdAt.toISOString(),
			last_seen_at: session.lastSeenAt.toISOString(),
			expires_at: session.expiresAt.toISOString(),
			isCurrent: session.isCurrent
		}));
	}
});

export const revokeSession = defineEndpoint({
	method: 'DELETE',
	path: '/api/auth/sessions/[sessionId]',
	tags: ['Auth'],
	summary: 'Revoke one session',
	description:
		'Takes effect on the next access-token expiry, not immediately: access tokens are stateless.',
	request: { params: sessionIdParamSchema },
	response: { schema: okSchema, description: 'Revoked.' },
	errors: { 401: 'Not signed in.', 404: 'No such session for this account.' },

	async handler({ params, event }) {
		const { auth } = await authFor(event);
		const { user } = await requirePlayer(event, auth);

		await auth.revokeSession(user.id, params.sessionId);
		return { ok: true as const };
	}
});
