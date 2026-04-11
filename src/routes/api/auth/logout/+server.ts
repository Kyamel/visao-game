import { json } from '@sveltejs/kit';
import {
	clearAuthSessionCookie,
	hashOpaqueToken,
	readAuthSessionToken
} from '$lib/server/auth/session';
import { AuthSessionRepository } from '$lib/server/repositories/auth-session-repository';

export async function POST({ locals, cookies }) {
	const rawToken = readAuthSessionToken(cookies);
	if (rawToken) {
		await AuthSessionRepository.deleteByTokenHash(locals.db, await hashOpaqueToken(rawToken));
	}
	clearAuthSessionCookie(cookies);
	return json({ authenticated: false });
}
