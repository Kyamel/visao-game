import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { generateOpaqueToken, hashOpaqueToken } from '$lib/server/auth/session';
import { sendPasswordResetEmail } from '$lib/server/email/resend';
import { PasswordResetTokenRepository } from '$lib/server/repositories/password-reset-token-repository';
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

		const resetToken = generateOpaqueToken();
		await PasswordResetTokenRepository.invalidateByEmailId(locals.db, identity.email.id);
		await PasswordResetTokenRepository.create(locals.db, {
			accountEmailId: identity.email.id,
			tokenHash: await hashOpaqueToken(resetToken),
			expiresAt: new Date(Date.now() + 1000 * 60 * 30).toISOString()
		});

		await sendPasswordResetEmail({
			apiKey: platform?.env.RESEND_API_KEY,
			from: platform?.env.RESEND_FROM_EMAIL,
			baseUrl: platform?.env.APP_BASE_URL ?? url.origin,
			to: identity.email.email,
			username: identity.player.username,
			token: resetToken
		});

		return json({ sent: true });
	} catch (err) {
		if (err instanceof z.ZodError) throw error(400, 'Dados invalidos.');
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
