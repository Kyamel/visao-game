import type { Cookies } from '@sveltejs/kit';
import type { Db } from '$lib/server/db/client';
import { readAuthSessionToken, hashOpaqueToken } from './session';
import { isUfopInstitutionalEmail } from './institutional-email';
import { AuthSessionRepository } from '../repositories/auth-session-repository';
import { PlayerRepository } from '../repositories/player-repository';

export type CurrentPlayer = {
	id: string;
	username: string;
	course: string;
	email: string | null;
	emailVerified: boolean;
	institutional: boolean;
};

export async function resolveCurrentPlayer(
	db: Db,
	cookies: Cookies
): Promise<{ player: CurrentPlayer; sessionId: string } | null> {
	const rawToken = readAuthSessionToken(cookies);
	if (!rawToken) return null;

	const tokenHash = await hashOpaqueToken(rawToken);
	const session = await AuthSessionRepository.findActiveByTokenHash(db, tokenHash);
	if (!session) return null;

	const player = await PlayerRepository.findById(db, session.account_id);
	if (!player) return null;

	const primaryEmail = await PlayerRepository.findPrimaryEmailByAccountId(db, player.id);

	return {
		player: {
			id: player.id,
			username: player.username,
			course: player.course,
			email: primaryEmail?.email ?? null,
			emailVerified: primaryEmail?.is_verified ?? false,
			institutional:
				(primaryEmail?.is_verified ?? false) &&
				isUfopInstitutionalEmail(primaryEmail?.email_normalized)
		},
		sessionId: session.id
	};
}
