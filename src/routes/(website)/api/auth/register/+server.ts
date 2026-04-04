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
		const body = registerSchema.parse(await request.json());
		const usernameLower = normalizeUsername(body.username);
		const emailNormalized = normalizeEmail(body.email);

		const [existingUsername, existingEmail] = await Promise.all([
			PlayerRepository.findByUsernameLower(locals.db, usernameLower),
			PlayerRepository.findEmailByNormalized(locals.db, emailNormalized)
		]);

		if (existingUsername) throw error(409, 'Nome de jogador indisponivel.');
		if (existingEmail) throw error(409, 'Email ja cadastrado.');

		const player = await PlayerRepository.create(locals.db, {
			username: body.username,
			course: body.course
		});
		await PlayerRepository.createCredential(locals.db, player.id, await hashPassword(body.password));
		const primaryEmail = await PlayerRepository.createPrimaryEmail(locals.db, player.id, body.email);

		const sessionToken = generateOpaqueToken();
		const sessionExpiry = createSessionExpiryDate();
		const ipHash = await hashIp(getClientAddress());
		const userAgent = request.headers.get('user-agent') ?? undefined;
		await AuthSessionRepository.create(locals.db, {
			accountId: player.id,
			tokenHash: await hashOpaqueToken(sessionToken),
			expiresAt: sessionExpiry.toISOString(),
			ipHash,
			userAgent
		});
		writeAuthSessionCookie(cookies, sessionToken, sessionExpiry);
		await rememberLoginDevice(locals.db, {
			accountId: player.id,
			ipHash,
			userAgent
		});

		const verificationToken = generateOpaqueToken();
		await EmailVerificationRepository.invalidateByEmailId(locals.db, primaryEmail.id);
		await EmailVerificationRepository.create(locals.db, {
			accountEmailId: primaryEmail.id,
			tokenHash: await hashOpaqueToken(verificationToken),
			expiresAt: new Date(Date.now() + 1000 * 60 * 30).toISOString()
		});
		await sendVerificationEmail({
			apiKey: platform?.env.RESEND_API_KEY,
			from: platform?.env.RESEND_FROM_EMAIL,
			baseUrl: platform?.env.APP_BASE_URL ?? url.origin,
			to: primaryEmail.email,
			username: player.username,
			token: verificationToken
		});

		return json({
			authenticated: true,
			player: {
				id: player.id,
				username: player.username,
				course: player.course,
				email: primaryEmail.email,
				emailVerified: false,
				institutional: false
			}
		});
	} catch (err) {
		if (err instanceof z.ZodError) throw error(400, 'Dados invalidos.');
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
