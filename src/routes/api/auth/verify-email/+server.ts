import { json, error } from '@sveltejs/kit';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { generateOpaqueToken, hashOpaqueToken } from '$lib/server/auth/session';
import { sendVerificationEmail } from '$lib/server/email/resend';
import { runD1Transaction } from '$lib/server/db/client';
import { emailVerificationTokens } from '$lib/server/db/schema';
import { PlayerRepository } from '$lib/server/repositories/player-repository';
import { getRuntimeEnv } from '$lib/server/runtime-env';

const EMAIL_COOLDOWN_MS = 60 * 1000;

export async function POST({ locals, platform, url }) {
	if (!locals.player) throw error(401, 'Login necessario.');
	const runtimeEnv = getRuntimeEnv(platform);
	const apiKey = runtimeEnv.RESEND_API_KEY;
	const from = runtimeEnv.RESEND_FROM_EMAIL;
	if (!apiKey || !from) throw error(500, 'Servico de email nao configurado.');

	const primaryEmail = await PlayerRepository.findPrimaryEmailByAccountId(locals.db, locals.player.id);
	if (!primaryEmail) throw error(400, 'Conta sem email principal.');
	if (primaryEmail.is_verified) {
		return json({ sent: false, alreadyVerified: true });
	}

	const [lastToken] = await locals.db
		.select({ created_at: emailVerificationTokens.created_at })
		.from(emailVerificationTokens)
		.where(eq(emailVerificationTokens.account_email_id, primaryEmail.id))
		.orderBy(desc(emailVerificationTokens.created_at))
		.limit(1);

	if (lastToken) {
		const elapsed = Date.now() - new Date(lastToken.created_at).getTime();
		if (elapsed < EMAIL_COOLDOWN_MS) {
			const secondsLeft = Math.ceil((EMAIL_COOLDOWN_MS - elapsed) / 1000);
			throw error(429, `Aguarde ${secondsLeft}s antes de solicitar outro email.`);
		}
	}

	const verificationToken = generateOpaqueToken();
	const verificationTokenHash = await hashOpaqueToken(verificationToken);
	const verificationExpiry = new Date(Date.now() + 1000 * 60 * 30).toISOString();
	const now = new Date().toISOString();

	await runD1Transaction(locals.db, [
		locals.db
			.update(emailVerificationTokens)
			.set({ used_at: now })
			.where(
				and(
					eq(emailVerificationTokens.account_email_id, primaryEmail.id),
					isNull(emailVerificationTokens.used_at)
				)
			),
		locals.db.insert(emailVerificationTokens).values({
			account_email_id: primaryEmail.id,
			token_hash: verificationTokenHash,
			expires_at: verificationExpiry
		})
	]);

	let verificationEmailSent = true;
	try {
		await sendVerificationEmail({
			apiKey,
			from,
			baseUrl: runtimeEnv.APP_BASE_URL ?? url.origin,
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
