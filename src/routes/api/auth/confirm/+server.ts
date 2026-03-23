import { redirect, error } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { players, emailVerificationTokens } from '$lib/server/db/schema';
import { eq, and, gt, isNull } from 'drizzle-orm';

export async function GET({ url }) {
	const token = url.searchParams.get('token');
	if (!token) {
		throw error(400, 'Token required');
	}

	try {
		const now = Math.floor(Date.now() / 1000);

		// Find valid token
		const tokenRecord = await db.select().from(emailVerificationTokens).where(
			and(
				eq(emailVerificationTokens.token, token),
				gt(emailVerificationTokens.expires_at, now),
				isNull(emailVerificationTokens.used_at)
			)
		).limit(1);

		if (tokenRecord.length === 0) {
			throw redirect(302, '/desafio?verified=false');
		}

		const { player_id, email } = tokenRecord[0];

		// Update player
		await db.update(players).set({
			email,
			email_verified: true,
			email_verified_at: now,
		}).where(eq(players.id, player_id));

		// Mark token as used
		await db.update(emailVerificationTokens).set({ used_at: now }).where(eq(emailVerificationTokens.id, tokenRecord[0].id));

		throw redirect(302, '/desafio?verified=true');
	} catch (err) {
		if (err instanceof Response) throw err; // redirect
		console.error(err);
		throw error(500, 'Internal server error');
	}
}