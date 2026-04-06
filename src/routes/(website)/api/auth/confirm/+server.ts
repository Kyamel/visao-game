import { error, redirect } from '@sveltejs/kit';
import { hashOpaqueToken } from '$lib/server/auth/session';
import { runInTransaction } from '$lib/server/db/client';
import { EmailVerificationRepository } from '$lib/server/repositories/email-verification-repository';
import { PlayerRepository } from '$lib/server/repositories/player-repository';

export async function GET({ url, locals }) {
	const token = url.searchParams.get('token');
	if (!token) throw error(400, 'Token required');

	try {
		const hashedToken = await hashOpaqueToken(token);
		const tokenRecord = await EmailVerificationRepository.findUsableByTokenHash(locals.db, hashedToken);
		if (!tokenRecord) throw redirect(302, '/verify?verified=false');

		const emailRecord = await PlayerRepository.findEmailById(locals.db, tokenRecord.account_email_id);
		if (!emailRecord) throw redirect(302, '/verify?verified=false');

		await runInTransaction(locals.db, async (tx) => {
			await PlayerRepository.markEmailVerified(tx, emailRecord.id);
			await EmailVerificationRepository.consume(tx, tokenRecord.id);
		});

		throw redirect(302, '/verify?verified=true');
	} catch (err) {
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
