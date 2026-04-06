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
import { rememberLoginDevice } from '$lib/server/auth/login-device';
import { hashIp } from '$lib/server/antiabuse/fingerprint';
import { sendVerificationEmail } from '$lib/server/email/resend';
import { runInTransaction } from '$lib/server/db/client';
import { PlayerRepository, normalizeEmail, normalizeUsername } from '$lib/server/repositories/player-repository';
import { AuthSessionRepository } from '$lib/server/repositories/auth-session-repository';
import { EmailVerificationRepository } from '$lib/server/repositories/email-verification-repository';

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
		const apiKey = platform?.env.RESEND_API_KEY;
		const from = platform?.env.RESEND_FROM_EMAIL;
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

		const sessionToken = generateOpaqueToken();
		const sessionTokenHash = await hashOpaqueToken(sessionToken);
		const sessionExpiry = createSessionExpiryDate();
		const ipHash = await hashIp(getClientAddress());
		const userAgent = request.headers.get('user-agent') ?? undefined;
		const verificationToken = generateOpaqueToken();
		const verificationTokenHash = await hashOpaqueToken(verificationToken);
		const passwordHash = await hashPassword(body.password);
		const verificationExpiry = new Date(Date.now() + 1000 * 60 * 30).toISOString();

		const { player, primaryEmail } = await runInTransaction(locals.db, async (tx) => {
			const player = await PlayerRepository.create(tx, {
				username: body.username,
				course: body.course
			});
			await PlayerRepository.createCredential(tx, player.id, passwordHash);
			const primaryEmail = await PlayerRepository.createPrimaryEmail(tx, player.id, body.email);
			await AuthSessionRepository.create(tx, {
				accountId: player.id,
				tokenHash: sessionTokenHash,
				expiresAt: sessionExpiry.toISOString(),
				ipHash,
				userAgent
			});
			await rememberLoginDevice(tx, {
				accountId: player.id,
				ipHash,
				userAgent
			});
			await EmailVerificationRepository.invalidateByEmailId(tx, primaryEmail.id);
			await EmailVerificationRepository.create(tx, {
				accountEmailId: primaryEmail.id,
				tokenHash: verificationTokenHash,
				expiresAt: verificationExpiry
			});

			return { player, primaryEmail };
		});

		writeAuthSessionCookie(cookies, sessionToken, sessionExpiry);

		let verificationEmailSent = true;
		try {
			await sendVerificationEmail({
			apiKey,
			from,
			baseUrl: platform?.env.APP_BASE_URL ?? url.origin,
			to: primaryEmail.email,
			username: player.username,
			token: verificationToken
			});
		} catch (emailErr) {
			verificationEmailSent = false;
			console.error('[auth:register:verification-email]', emailErr);
		}

		return json({
			authenticated: true,
			player: {
				id: player.id,
				username: player.username,
				course: player.course,
				email: primaryEmail.email,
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
