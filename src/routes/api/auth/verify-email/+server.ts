import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { players, emailVerificationTokens } from '$lib/server/db/schema';
import { eq, and } from 'drizzle-orm';

const verifyEmailSchema = z.object({
	playerId: z.uuid(),
	email: z.email()
});

export async function POST({ request, locals }) {
	try {
		const body = await request.json();
		const { playerId, email } = verifyEmailSchema.parse(body);

		const db = locals.db;

		const existingVerified = await db
			.select()
			.from(players)
			.where(and(eq(players.email, email), eq(players.email_verified, true)))
			.limit(1);
		if (existingVerified.length > 0) {
			throw error(409, 'Email already verified by another account');
		}

		const player = await db.select().from(players).where(eq(players.id, playerId)).limit(1);
		if (player.length === 0) {
			throw error(400, 'Player not found');
		}

		const token = crypto.randomUUID();
		const expiresAt = Math.floor(Date.now() / 1000) + 1800; // 30 min

		// Invalidate previous tokens for this player
		await db
			.update(emailVerificationTokens)
			.set({ used_at: Math.floor(Date.now() / 1000) })
			.where(eq(emailVerificationTokens.player_id, playerId));

		await db.insert(emailVerificationTokens).values({ player_id: playerId, email, token, expires_at: expiresAt });

		// TODO: Send magic link email to user
		// The link should be: /api/auth/confirm?token=${token}

		return json({ sent: true });
	} catch (err: unknown) {
		if (err instanceof z.ZodError) {
			throw error(400, 'Invalid input');
		}
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
