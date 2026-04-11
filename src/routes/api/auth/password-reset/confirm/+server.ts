import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { hashPassword } from '$lib/server/auth/password';
import { hashOpaqueToken } from '$lib/server/auth/session';
import { runD1Transaction } from '$lib/server/db/client';
import { accountCredentials, passwordResetTokens, authSessions } from '$lib/server/db/schema';
import { PasswordResetTokenRepository } from '$lib/server/repositories/password-reset-token-repository';
import { PlayerRepository } from '$lib/server/repositories/player-repository';

const passwordResetConfirmSchema = z
	.object({
		token: z.string().min(20).max(512),
		password: z.string().min(8).max(128),
		passwordConfirm: z.string().min(8).max(128)
	})
	.refine((value) => value.password === value.passwordConfirm, {
		message: 'As senhas nao conferem.',
		path: ['passwordConfirm']
	});

export async function POST({ request, locals }) {
	try {
		const body = passwordResetConfirmSchema.parse(await request.json());
		const hashedToken = await hashOpaqueToken(body.token);
		const tokenRecord = await PasswordResetTokenRepository.findUsableByTokenHash(
			locals.db,
			hashedToken
		);
		if (!tokenRecord) throw error(400, 'Link invalido ou expirado.');

		const emailRecord = await PlayerRepository.findEmailById(
			locals.db,
			tokenRecord.account_email_id
		);
		if (!emailRecord) throw error(400, 'Conta sem email principal.');

		// Pre-check so we can fail fast before the batch.
		const existingCredential = await PlayerRepository.findCredentialByAccountId(
			locals.db,
			emailRecord.account_id
		);
		if (!existingCredential) throw error(400, 'Conta sem senha cadastrada.');

		const passwordHash = await hashPassword(body.password);
		const now = new Date().toISOString();

		await runD1Transaction(locals.db, [
			locals.db
				.update(accountCredentials)
				.set({ password_hash: passwordHash, updated_at: now })
				.where(eq(accountCredentials.account_id, emailRecord.account_id)),
			locals.db
				.update(passwordResetTokens)
				.set({ used_at: now })
				.where(eq(passwordResetTokens.id, tokenRecord.id)),
			locals.db.delete(authSessions).where(eq(authSessions.account_id, emailRecord.account_id))
		]);

		return json({ reset: true });
	} catch (err) {
		if (err instanceof z.ZodError) {
			throw error(400, err.issues[0]?.message ?? 'Dados invalidos.');
		}
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
