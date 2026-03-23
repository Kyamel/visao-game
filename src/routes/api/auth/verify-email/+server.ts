import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { players, emailVerificationTokens } from '$lib/server/db/schema';
import { eq, and } from 'drizzle-orm';

const verifyEmailSchema = z.object({
	playerId: z.string().uuid(),
	email: z.string().email(),
});

export async function POST({ request }) {
	try {
		const body = await request.json();
		const { playerId, email } = verifyEmailSchema.parse(body);

		if (!email.endsWith('@ufop.edu.br')) {
			throw error(400, 'Email must be @ufop.edu.br');
		}

		// Check if email is already verified by another account
		const existingVerified = await db.select().from(players).where(and(eq(players.email, email), eq(players.email_verified, true))).limit(1);
		if (existingVerified.length > 0) {
			throw error(409, 'Email already verified by another account');
		}

		// Check if player exists
		const player = await db.select().from(players).where(eq(players.id, playerId)).limit(1);
		if (player.length === 0) {
			throw error(400, 'Player not found');
		}

		// Generate token
		const token = crypto.randomUUID();
		const expiresAt = Math.floor(Date.now() / 1000) + 1800; // 30 min

		// Invalidate previous tokens
		await db.update(emailVerificationTokens).set({ used_at: Math.floor(Date.now() / 1000) }).where(eq(emailVerificationTokens.player_id, playerId));

		// Insert new token
		await db.insert(emailVerificationTokens).values({
			player_id: playerId,
			email,
			token,
			expires_at: expiresAt,
		});

		// TODO: Send email with magic link
		// For now, just return sent: true

		return json({ sent: true });
	} catch (err) {
		if (err instanceof z.ZodError) {
			throw error(400, 'Invalid input');
		}
		console.error(err);
		throw error(500, 'Internal server error');
	}
}