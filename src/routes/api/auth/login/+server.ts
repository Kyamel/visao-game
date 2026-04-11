import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { and, count, eq, gt } from 'drizzle-orm';
import { verifyPassword } from '$lib/server/auth/password';
import { isUfopInstitutionalEmail } from '$lib/server/auth/institutional-email';
import {
	createSessionExpiryDate,
	generateOpaqueToken,
	hashOpaqueToken,
	writeAuthSessionCookie
} from '$lib/server/auth/session';
import { hashDeviceFingerprint, describeDevice } from '$lib/server/auth/login-device';
import { sendNewDeviceLoginEmail } from '$lib/server/email/resend';
import { runD1Transaction } from '$lib/server/db/client';
import { authSessions, knownLoginDevices, failedLoginAttempts } from '$lib/server/db/schema';
import { PlayerRepository } from '$lib/server/repositories/player-repository';
import { KnownLoginDeviceRepository } from '$lib/server/repositories/known-login-device-repository';
import { hashIp } from '$lib/server/antiabuse/fingerprint';

const LOGIN_WINDOW_MS = 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;

const loginSchema = z.object({
	login: z.string().trim().min(3).max(254),
	password: z.string().min(8).max(128)
});

export async function POST({ request, locals, cookies, getClientAddress, platform, url }) {
	try {
		const body = loginSchema.parse(await request.json());
		const loginLower = body.login.toLowerCase();
		const windowStart = new Date(Date.now() - LOGIN_WINDOW_MS).toISOString();

		const [{ value: recentFailures }] = await locals.db
			.select({ value: count() })
			.from(failedLoginAttempts)
			.where(
				and(
					eq(failedLoginAttempts.login_lower, loginLower),
					gt(failedLoginAttempts.attempted_at, windowStart)
				)
			);

		if (recentFailures >= MAX_FAILED_ATTEMPTS) {
			throw error(429, 'Muitas tentativas. Redefina sua senha ou tente novamente em 1 minuto.');
		}

		const identity = await PlayerRepository.findByLogin(locals.db, body.login);
		if (!identity) {
			await locals.db.insert(failedLoginAttempts).values({ login_lower: loginLower });
			throw error(401, 'Credenciais inválidas.');
		}

		const credential = await PlayerRepository.findCredentialByAccountId(
			locals.db,
			identity.player.id
		);
		if (!credential) {
			await locals.db.insert(failedLoginAttempts).values({ login_lower: loginLower });
			throw error(401, 'Credenciais inválidas.');
		}

		const matches = await verifyPassword(body.password, credential.password_hash);
		if (!matches) {
			await locals.db.insert(failedLoginAttempts).values({ login_lower: loginLower });
			throw error(401, 'Credenciais inválidas.');
		}

		await locals.db
			.delete(failedLoginAttempts)
			.where(eq(failedLoginAttempts.login_lower, loginLower));

		const ipHash = await hashIp(getClientAddress());
		const userAgent = request.headers.get('user-agent') ?? undefined;
		const sessionToken = generateOpaqueToken();
		const sessionTokenHash = await hashOpaqueToken(sessionToken);
		const sessionExpiry = createSessionExpiryDate();

		// All reads before the batch.
		const deviceHash = await hashDeviceFingerprint(userAgent);
		const deviceLabel = describeDevice(userAgent);
		const existingDevice = await KnownLoginDeviceRepository.findByAccountAndHash(
			locals.db,
			identity.player.id,
			deviceHash
		);

		const now = new Date().toISOString();
		let shouldAlert = false;

		if (existingDevice) {
			await runD1Transaction(locals.db, [
				locals.db.insert(authSessions).values({
					account_id: identity.player.id,
					token_hash: sessionTokenHash,
					expires_at: sessionExpiry.toISOString(),
					ip_hash: ipHash,
					user_agent: userAgent
				}),
				locals.db
					.update(knownLoginDevices)
					.set({
						device_label: deviceLabel,
						user_agent: userAgent,
						last_ip_hash: ipHash,
						last_seen_at: now
					})
					.where(eq(knownLoginDevices.id, existingDevice.id))
			]);
		} else {
			// Count known devices before the batch to decide whether to alert.
			const knownCount = await KnownLoginDeviceRepository.countByAccountId(
				locals.db,
				identity.player.id
			);
			shouldAlert = knownCount > 0;

			await runD1Transaction(locals.db, [
				locals.db.insert(authSessions).values({
					account_id: identity.player.id,
					token_hash: sessionTokenHash,
					expires_at: sessionExpiry.toISOString(),
					ip_hash: ipHash,
					user_agent: userAgent
				}),
				locals.db.insert(knownLoginDevices).values({
					account_id: identity.player.id,
					device_hash: deviceHash,
					device_label: deviceLabel,
					user_agent: userAgent,
					last_ip_hash: ipHash
				})
			]);
		}

		writeAuthSessionCookie(cookies, sessionToken, sessionExpiry);

		if (shouldAlert && identity.email?.email) {
			// Use waitUntil so the Worker is kept alive until the email resolves.
			// A plain `void` promise can be killed as soon as the Response is returned.
			platform?.ctx.waitUntil(
				sendNewDeviceLoginEmail({
					apiKey: platform.env.RESEND_API_KEY,
					from: platform.env.RESEND_FROM_EMAIL,
					baseUrl: platform.env.APP_BASE_URL ?? url.origin,
					to: identity.email.email,
					username: identity.player.username,
					deviceLabel,
					occurredAt: new Date().toISOString()
				}).catch((emailErr) => {
					console.error('[auth:new-device-email]', emailErr);
				})
			);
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
