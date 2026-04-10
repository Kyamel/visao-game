import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { COURSES } from '$lib/constants';
import { hashPassword } from '$lib/server/auth/password';
import {
	createSessionExpiryDate,
	generateOpaqueToken,
	hashOpaqueToken,
	writeAuthSessionCookie
} from '$lib/server/auth/session';
import { hashDeviceFingerprint, describeDevice } from '$lib/server/auth/login-device';
import { hashIp } from '$lib/server/antiabuse/fingerprint';
import { checkIpRateLimit } from '$lib/server/antiabuse/ip-rate-limiter';
import { sendVerificationEmail } from '$lib/server/email/resend';
import { runD1Transaction } from '$lib/server/db/client';
import {
	accounts,
	accountCredentials,
	accountEmails,
	authSessions,
	knownLoginDevices,
	emailVerificationTokens
} from '$lib/server/db/schema';
import { PlayerRepository, normalizeEmail, normalizeUsername } from '$lib/server/repositories/player-repository';
import { getRuntimeEnv } from '$lib/server/runtime-env';

const registerSchema = z.object({
	username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9._-]+$/),
	course: z
		.enum(COURSES)
		.optional()
		.transform((value) => value ?? 'nenhum'),
	email: z.email(),
	password: z.string().min(8).max(128)
});

export async function POST({ request, locals, cookies, getClientAddress, platform, url }) {
	try {
		const clientIp = getClientAddress();
		const ipHash = await hashIp(clientIp);

		if (!(await checkIpRateLimit(locals.db, 'register', ipHash, 20, 60 * 60 * 1000))) {
			throw error(429, 'Muitas tentativas de registro. Tente novamente mais tarde.');
		}

		const runtimeEnv = getRuntimeEnv(platform);
		const apiKey = runtimeEnv.RESEND_API_KEY;
		const from = runtimeEnv.RESEND_FROM_EMAIL;
		if (!apiKey || !from) throw error(500, 'Servico de email nao configurado.');

		const body = registerSchema.parse(await request.json());
		const usernameLower = normalizeUsername(body.username);
		const emailNormalized = normalizeEmail(body.email);

		const [existingUsername, existingEmail] = await Promise.all([
			PlayerRepository.findByUsernameLower(locals.db, usernameLower),
			PlayerRepository.findEmailByNormalized(locals.db, emailNormalized)
		]);

		if (existingUsername) throw error(409, 'Nome de jogador indisponivel.');
		if (existingEmail) throw error(409, 'Email ja cadastrado.');

		// Pre-generate all IDs so we can wire FK references without intermediate DB round-trips.
		const playerId = crypto.randomUUID();
		const primaryEmailId = crypto.randomUUID();
		const verificationTokenId = crypto.randomUUID();
		const now = new Date().toISOString();

		const sessionToken = generateOpaqueToken();
		const sessionTokenHash = await hashOpaqueToken(sessionToken);
		const sessionExpiry = createSessionExpiryDate();
		const userAgent = request.headers.get('user-agent') ?? undefined;
		const verificationToken = generateOpaqueToken();
		const verificationTokenHash = await hashOpaqueToken(verificationToken);
		const verificationExpiry = new Date(Date.now() + 1000 * 60 * 30).toISOString();
		const passwordHash = await hashPassword(body.password);
		const deviceHash = await hashDeviceFingerprint(userAgent);
		const deviceLabel = describeDevice(userAgent);

		await runD1Transaction(locals.db, [
			locals.db.insert(accounts).values({
				id: playerId,
				username: body.username.trim(),
				username_lower: usernameLower,
				course: body.course,
				created_at: now,
				updated_at: now
			}),
			locals.db.insert(accountCredentials).values({
				account_id: playerId,
				password_hash: passwordHash,
				created_at: now,
				updated_at: now
			}),
			locals.db.insert(accountEmails).values({
				id: primaryEmailId,
				account_id: playerId,
				email: body.email.trim(),
				email_normalized: emailNormalized,
				is_primary: true,
				is_verified: false,
				created_at: now,
				updated_at: now
			}),
			locals.db.insert(authSessions).values({
				account_id: playerId,
				token_hash: sessionTokenHash,
				expires_at: sessionExpiry.toISOString(),
				ip_hash: ipHash,
				user_agent: userAgent,
				created_at: now,
				last_seen_at: now
			}),
			locals.db.insert(knownLoginDevices).values({
				account_id: playerId,
				device_hash: deviceHash,
				device_label: deviceLabel,
				user_agent: userAgent,
				last_ip_hash: ipHash,
				first_seen_at: now,
				last_seen_at: now
			}),
			locals.db.insert(emailVerificationTokens).values({
				id: verificationTokenId,
				account_email_id: primaryEmailId,
				token_hash: verificationTokenHash,
				expires_at: verificationExpiry,
				created_at: now
			})
		]);

		writeAuthSessionCookie(cookies, sessionToken, sessionExpiry);

		let verificationEmailSent = true;
		try {
			await sendVerificationEmail({
				apiKey,
				from,
				baseUrl: runtimeEnv.APP_BASE_URL ?? url.origin,
				to: body.email.trim(),
				username: body.username.trim(),
				token: verificationToken
			});
		} catch (emailErr) {
			verificationEmailSent = false;
			console.error('[auth:register:verification-email]', emailErr);
		}

		return json({
			authenticated: true,
			player: {
				id: playerId,
				username: body.username.trim(),
				course: body.course,
				email: body.email.trim(),
				emailVerified: false,
				institutional: false
			},
			verificationEmailSent
		});
	} catch (err) {
		if (err instanceof z.ZodError) throw error(400, 'Dados invalidos.');
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
