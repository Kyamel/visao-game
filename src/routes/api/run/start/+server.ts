import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { players, runs } from '$lib/server/db/schema';
import { COURSES } from '$lib/constants';
import { eq } from 'drizzle-orm';

const startRunSchema = z.object({
	name: z.string().min(1).max(64),
	course: z.enum(COURSES),
	email: z.email().nullable().optional()
});

export async function POST({ request, getClientAddress, locals }) {
	try {
		const body = await request.json();
		const { name, course, email } = startRunSchema.parse(body);

		const db = locals.db;
		let playerId: string;
		let emailPendingVerification = false;

		if (email) {
			const existingPlayer = await db.select().from(players).where(eq(players.email, email)).limit(1);
			if (existingPlayer.length > 0) {
				playerId = existingPlayer[0].id;
				// Update name/course in case they changed
				await db.update(players).set({ name, course }).where(eq(players.id, playerId));
			} else {
				const newPlayer = await db
					.insert(players)
					.values({ name, course, email, email_verified: false })
					.returning();
				playerId = newPlayer[0].id;
				emailPendingVerification = true; // any email can be verified
			}
		} else {
			const newPlayer = await db.insert(players).values({ name, course }).returning();
			playerId = newPlayer[0].id;
		}

		const ipRaw = getClientAddress();
		const ipHash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ipRaw));
		const ipHashHex = Array.from(new Uint8Array(ipHash))
			.map((b) => b.toString(16).padStart(2, '0'))
			.join('');

		const newRun = await db
			.insert(runs)
			.values({ player_id: playerId, score: 0, duration_seconds: 0, ip_hash: ipHashHex })
			.returning();

		return json({ runId: newRun[0].id, playerId, emailPendingVerification });
	} catch (err) {
		if (err instanceof z.ZodError) {
			throw error(400, 'Invalid input');
		}
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
