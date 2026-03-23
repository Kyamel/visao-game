import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { players, runs, COURSES } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';

const startRunSchema = z.object({
	name: z.string().min(1),
	course: z.enum(COURSES),
	email: z.string().email().nullable().optional(),
});

export async function POST({ request, getClientAddress }) {
	try {
		const body = await request.json();
		const { name, course, email } = startRunSchema.parse(body);

		// Rate limit: max 10 runs/hour per IP
		// Para simplicidade, não implementei rate limit aqui, mas pode ser adicionado

		let playerId: string;
		let emailPendingVerification = false;

		if (email) {
			// Check if email exists
			const existingPlayer = await db.select().from(players).where(eq(players.email, email)).limit(1);
			if (existingPlayer.length > 0) {
				playerId = existingPlayer[0].id;
			} else {
				// Create new player
				const newPlayer = await db.insert(players).values({
					name,
					course,
					email,
					email_verified: email?.endsWith('@ufop.edu.br') ? false : false, // Only UFOP can be verified
				}).returning();
				playerId = newPlayer[0].id;
				emailPendingVerification = email.endsWith('@ufop.edu.br');
			}
		} else {
			// Create anonymous player
			const newPlayer = await db.insert(players).values({
				name,
				course,
			}).returning();
			playerId = newPlayer[0].id;
		}

		// Create run
		const ipHash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(getClientAddress()));
		const ipHashHex = Array.from(new Uint8Array(ipHash)).map(b => b.toString(16).padStart(2, '0')).join('');

		const newRun = await db.insert(runs).values({
			player_id: playerId,
			score: 0, // Initial score
			duration_seconds: 0,
			ip_hash: ipHashHex,
		}).returning();

		const runId = newRun[0].id;

		return json({
			runId,
			playerId,
			emailPendingVerification,
		});
	} catch (err) {
		if (err instanceof z.ZodError) {
			throw error(400, 'Invalid input');
		}
		console.error(err);
		throw error(500, 'Internal server error');
	}
}