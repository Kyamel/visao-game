import { json, error } from '@sveltejs/kit';
import {
	generateOpaqueToken,
	hashOpaqueToken
} from '$lib/server/auth/session';
import { sendVerificationEmail } from '$lib/server/email/resend';
import { runInTransaction } from '$lib/server/db/client';
import { PlayerRepository } from '$lib/server/repositories/player-repository';
import { EmailVerificationRepository } from '$lib/server/repositories/email-verification-repository';

export async function POST({ locals, platform, url }) {
	if (!locals.player) throw error(401, 'Login necessario.');
	const apiKey = platform?.env.RESEND_API_KEY;
	const from = platform?.env.RESEND_FROM_EMAIL;
	if (!apiKey || !from) throw error(500, 'Servico de email nao configurado.');

	const primaryEmail = await PlayerRepository.findPrimaryEmailByAccountId(locals.db, locals.player.id);
	if (!primaryEmail) throw error(400, 'Conta sem email principal.');
	if (primaryEmail.is_verified) {
		return json({ sent: false, alreadyVerified: true });
	}

	const verificationToken = generateOpaqueToken();
	await runInTransaction(locals.db, async (tx) => {
		await EmailVerificationRepository.invalidateByEmailId(tx, primaryEmail.id);
		await EmailVerificationRepository.create(tx, {
			accountEmailId: primaryEmail.id,
			tokenHash: await hashOpaqueToken(verificationToken),
			expiresAt: new Date(Date.now() + 1000 * 60 * 30).toISOString()
		});
	});

	let verificationEmailSent = true;
	try {
		await sendVerificationEmail({
			apiKey,
			from,
			baseUrl: platform?.env.APP_BASE_URL ?? url.origin,
			to: primaryEmail.email,
			username: locals.player.username,
			token: verificationToken
		});
	} catch (emailErr) {
		verificationEmailSent = false;
		console.error('[auth:verify-email]', emailErr);
	}

	return json({ sent: verificationEmailSent, alreadyVerified: false });
}
