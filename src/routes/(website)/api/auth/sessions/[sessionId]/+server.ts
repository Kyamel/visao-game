import { json, error } from '@sveltejs/kit';
import { AuthSessionRepository } from '$lib/server/repositories/auth-session-repository';

export async function DELETE({ locals, params }) {
	if (!locals.player) throw error(401, 'Login necessario.');

	const deleted = await AuthSessionRepository.deleteByIdAndAccountId(
		locals.db,
		params.sessionId,
		locals.player.id
	);

	if (!deleted) throw error(404, 'Sessao nao encontrada.');

	return json({ deleted: true });
}
