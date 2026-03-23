import { redirect, error } from '@sveltejs/kit';
import { players, emailVerificationTokens } from '$lib/server/db/schema';
import { eq, and, gt, isNull } from 'drizzle-orm';

export async function GET({ url, locals }) {
	const token = url.searchParams.get('token');
	if (!token) {
		throw error(400, 'Token required');
	}

	try {
		const db = locals.db;
		const now = Math.floor(Date.now() / 1000);

		const tokenRecord = await db
			.select()
			.from(emailVerificationTokens)
			.where(
				and(
					eq(emailVerificationTokens.token, token),
					gt(emailVerificationTokens.expires_at, now),
					isNull(emailVerificationTokens.used_at)
				)
			)
			.limit(1);

		if (tokenRecord.length === 0) {
			throw redirect(302, '/play?verified=false');
		}

		const { player_id, email } = tokenRecord[0];

		await db
			.update(players)
			.set({ email, email_verified: true, email_verified_at: now })
			.where(eq(players.id, player_id));

		await db
			.update(emailVerificationTokens)
			.set({ used_at: now })
			.where(eq(emailVerificationTokens.id, tokenRecord[0].id));

		throw redirect(302, '/play?verified=true');
	} catch (err: unknown) {
		if (err && typeof err === 'object' && 'status' in err) throw err; // pass through redirects
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
