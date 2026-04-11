import { json, error } from '@sveltejs/kit';
import { AuthSessionRepository } from '$lib/server/repositories/auth-session-repository';

export async function GET({ locals }) {
	if (!locals.player) throw error(401, 'Login necessario.');

	const sessions = await AuthSessionRepository.listActiveByAccountId(locals.db, locals.player.id);

	return json(
		sessions.map((s) => ({
			id: s.id,
			user_agent: s.user_agent,
			created_at: s.created_at,
			last_seen_at: s.last_seen_at,
			expires_at: s.expires_at,
			isCurrent: s.id === locals.sessionId
		}))
	);
}
