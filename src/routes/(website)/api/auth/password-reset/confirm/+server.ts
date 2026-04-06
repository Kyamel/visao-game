import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { hashPassword } from '$lib/server/auth/password';
import { hashOpaqueToken } from '$lib/server/auth/session';
import { runInTransaction } from '$lib/server/db/client';
import { PasswordResetTokenRepository } from '$lib/server/repositories/password-reset-token-repository';
import { PlayerRepository } from '$lib/server/repositories/player-repository';
import { AuthSessionRepository } from '$lib/server/repositories/auth-session-repository';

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
		const tokenRecord = await PasswordResetTokenRepository.findUsableByTokenHash(locals.db, hashedToken);
		if (!tokenRecord) throw error(400, 'Link invalido ou expirado.');

		const emailRecord = await PlayerRepository.findEmailById(locals.db, tokenRecord.account_email_id);
		if (!emailRecord) throw error(400, 'Conta sem email principal.');

		const passwordHash = await hashPassword(body.password);
		const updatedCredential = await runInTransaction(locals.db, async (tx) => {
			const updatedCredential = await PlayerRepository.updateCredentialPassword(
				tx,
				emailRecord.account_id,
				passwordHash
			);
			if (!updatedCredential) return null;

			await PasswordResetTokenRepository.consume(tx, tokenRecord.id);
			await AuthSessionRepository.deleteByAccountId(tx, emailRecord.account_id);
			return updatedCredential;
		});
		if (!updatedCredential) throw error(400, 'Conta sem senha cadastrada.');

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
