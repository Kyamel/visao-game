import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { verifyPassword } from '$lib/server/auth/password';
import {
	createSessionExpiryDate,
	generateOpaqueToken,
	hashOpaqueToken,
	writeAuthSessionCookie
} from '$lib/server/auth/session';
import { PlayerRepository } from '$lib/server/repositories/player-repository';
import { AuthSessionRepository } from '$lib/server/repositories/auth-session-repository';
import { hashIp } from '$lib/server/antiabuse/fingerprint';

const loginSchema = z.object({
	login: z.string().trim().min(3).max(254),
	password: z.string().min(8).max(128)
});

export async function POST({ request, locals, cookies, getClientAddress }) {
	try {
		const body = loginSchema.parse(await request.json());
		const identity = await PlayerRepository.findByLogin(locals.db, body.login);
		if (!identity) throw error(401, 'Credenciais inválidas.');

		const credential = await PlayerRepository.findCredentialByAccountId(locals.db, identity.player.id);
		if (!credential) throw error(401, 'Credenciais inválidas.');

		const matches = await verifyPassword(body.password, credential.password_hash);
		if (!matches) throw error(401, 'Credenciais inválidas.');

		const sessionToken = generateOpaqueToken();
		const sessionExpiry = createSessionExpiryDate();
		await AuthSessionRepository.create(locals.db, {
			accountId: identity.player.id,
			tokenHash: await hashOpaqueToken(sessionToken),
			expiresAt: sessionExpiry.toISOString(),
			ipHash: await hashIp(getClientAddress()),
			userAgent: request.headers.get('user-agent') ?? undefined
		});
		writeAuthSessionCookie(cookies, sessionToken, sessionExpiry);

		return json({
			authenticated: true,
			player: {
				id: identity.player.id,
				username: identity.player.username,
				course: identity.player.course,
				email: identity.email?.email ?? null,
				emailVerified: identity.email?.is_verified ?? false,
				institutional:
					(identity.email?.is_verified ?? false) &&
					(identity.email?.email_normalized.endsWith('@ufop.edu.br') ?? false)
			}
		});
	} catch (err) {
		if (err instanceof z.ZodError) throw error(400, 'Dados invalidos.');
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
