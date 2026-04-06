import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { verifyPassword } from '$lib/server/auth/password';
import { isUfopInstitutionalEmail } from '$lib/server/auth/institutional-email';
import {
	createSessionExpiryDate,
	generateOpaqueToken,
	hashOpaqueToken,
	writeAuthSessionCookie
} from '$lib/server/auth/session';
import { rememberLoginDevice } from '$lib/server/auth/login-device';
import { sendNewDeviceLoginEmail } from '$lib/server/email/resend';
import { runInTransaction } from '$lib/server/db/client';
import { PlayerRepository } from '$lib/server/repositories/player-repository';
import { AuthSessionRepository } from '$lib/server/repositories/auth-session-repository';
import { hashIp } from '$lib/server/antiabuse/fingerprint';

const loginSchema = z.object({
	login: z.string().trim().min(3).max(254),
	password: z.string().min(8).max(128)
});

export async function POST({ request, locals, cookies, getClientAddress, platform, url }) {
	try {
		const body = loginSchema.parse(await request.json());
		const identity = await PlayerRepository.findByLogin(locals.db, body.login);
		if (!identity) throw error(401, 'Credenciais inválidas.');

		const credential = await PlayerRepository.findCredentialByAccountId(locals.db, identity.player.id);
		if (!credential) throw error(401, 'Credenciais inválidas.');

		const matches = await verifyPassword(body.password, credential.password_hash);
		if (!matches) throw error(401, 'Credenciais inválidas.');

		const ipHash = await hashIp(getClientAddress());
		const userAgent = request.headers.get('user-agent') ?? undefined;
		const sessionToken = generateOpaqueToken();
		const sessionTokenHash = await hashOpaqueToken(sessionToken);
		const sessionExpiry = createSessionExpiryDate();

		const rememberedDevice = await runInTransaction(locals.db, async (tx) => {
			await AuthSessionRepository.create(tx, {
				accountId: identity.player.id,
				tokenHash: sessionTokenHash,
				expiresAt: sessionExpiry.toISOString(),
				ipHash,
				userAgent
			});

			return rememberLoginDevice(tx, {
				accountId: identity.player.id,
				ipHash,
				userAgent
			});
		});
		writeAuthSessionCookie(cookies, sessionToken, sessionExpiry);

		if (rememberedDevice.shouldAlert && identity.email?.email) {
			void sendNewDeviceLoginEmail({
				apiKey: platform?.env.RESEND_API_KEY,
				from: platform?.env.RESEND_FROM_EMAIL,
				baseUrl: platform?.env.APP_BASE_URL ?? url.origin,
				to: identity.email.email,
				username: identity.player.username,
				deviceLabel: rememberedDevice.deviceLabel,
				occurredAt: new Date().toISOString()
			}).catch((emailErr) => {
				console.error('[auth:new-device-email]', emailErr);
			});
		}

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
					isUfopInstitutionalEmail(identity.email?.email_normalized)
			}
		});
	} catch (err) {
		if (err instanceof z.ZodError) throw error(400, 'Dados invalidos.');
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
