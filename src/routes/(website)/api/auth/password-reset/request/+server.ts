import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { and, eq, isNull } from 'drizzle-orm';
import { generateOpaqueToken, hashOpaqueToken } from '$lib/server/auth/session';
import { sendPasswordResetEmail } from '$lib/server/email/resend';
import { runD1Transaction } from '$lib/server/db/client';
import { passwordResetTokens } from '$lib/server/db/schema';
import { PlayerRepository } from '$lib/server/repositories/player-repository';

const passwordResetRequestSchema = z.object({
	login: z.string().trim().min(3).max(254)
});

export async function POST({ request, locals, platform, url }) {
	try {
		const body = passwordResetRequestSchema.parse(await request.json());
		const identity = await PlayerRepository.findByLogin(locals.db, body.login);

		if (!identity?.email) {
			return json({ sent: true });
		}
		const emailRecord = identity.email;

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
				apiKey: platform?.env.RESEND_API_KEY,
				from: platform?.env.RESEND_FROM_EMAIL,
				baseUrl: platform?.env.APP_BASE_URL ?? url.origin,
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
