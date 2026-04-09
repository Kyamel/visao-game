import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { generateOpaqueToken, hashOpaqueToken } from '$lib/server/auth/session';
import { sendPasswordResetEmail } from '$lib/server/email/resend';
import { runD1Transaction } from '$lib/server/db/client';
import { passwordResetTokens } from '$lib/server/db/schema';
import { PlayerRepository } from '$lib/server/repositories/player-repository';
import { getRuntimeEnv } from '$lib/server/runtime-env';

const EMAIL_COOLDOWN_MS = 60 * 1000;

const passwordResetRequestSchema = z.object({
	login: z.string().trim().min(3).max(254)
});

export async function POST({ request, locals, platform, url }) {
	try {
		const runtimeEnv = getRuntimeEnv(platform);
		const body = passwordResetRequestSchema.parse(await request.json());
		const identity = await PlayerRepository.findByLogin(locals.db, body.login);

		if (!identity?.email) {
			return json({ sent: true });
		}
		const emailRecord = identity.email;

		const [lastToken] = await locals.db
			.select({ created_at: passwordResetTokens.created_at })
			.from(passwordResetTokens)
			.where(eq(passwordResetTokens.account_email_id, emailRecord.id))
			.orderBy(desc(passwordResetTokens.created_at))
			.limit(1);

		if (lastToken) {
			const elapsed = Date.now() - new Date(lastToken.created_at).getTime();
			if (elapsed < EMAIL_COOLDOWN_MS) {
				const secondsLeft = Math.ceil((EMAIL_COOLDOWN_MS - elapsed) / 1000);
				throw error(429, `Aguarde ${secondsLeft}s antes de solicitar outro email.`);
			}
		}

		const resetToken = generateOpaqueToken();
		const resetTokenHash = await hashOpaqueToken(resetToken);
		const resetExpiry = new Date(Date.now() + 1000 * 60 * 30).toISOString();
		const now = new Date().toISOString();

		await runD1Transaction(locals.db, [
			locals.db
				.update(passwordResetTokens)
				.set({ used_at: now })
				.where(
					and(
						eq(passwordResetTokens.account_email_id, emailRecord.id),
						isNull(passwordResetTokens.used_at)
					)
				),
			locals.db.insert(passwordResetTokens).values({
				account_email_id: emailRecord.id,
				token_hash: resetTokenHash,
				expires_at: resetExpiry
			})
		]);

		try {
			await sendPasswordResetEmail({
				apiKey: runtimeEnv.RESEND_API_KEY,
				from: runtimeEnv.RESEND_FROM_EMAIL,
				baseUrl: runtimeEnv.APP_BASE_URL ?? url.origin,
				to: emailRecord.email,
				username: identity.player.username,
				token: resetToken
			});
		} catch (emailErr) {
			console.error('[auth:password-reset-email]', emailErr);
		}

		return json({ sent: true });
	} catch (err) {
		if (err instanceof z.ZodError) throw error(400, 'Dados invalidos.');
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
