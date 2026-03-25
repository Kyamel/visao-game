import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { players, runs } from '$lib/server/db/schema';
import { COURSES } from '$lib/constants';
import { eq } from 'drizzle-orm';

const ENGINE_VERSION = '1.0.0';
const TICK_RATE = 60;

const DEFAULT_CONFIG = {
	tickRate: TICK_RATE,
	worldWidth: 420,
	worldHeight: 860,
	playerLives: 3
};

const startRunSchema = z.object({
	name: z.string().min(1).max(64),
	course: z.enum(COURSES),
	email: z.email().nullable().optional()
});

async function hashToken(token: string): Promise<string> {
	const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
	return Array.from(new Uint8Array(buf))
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');
}

export async function POST({ request, getClientAddress, locals }) {
	try {
		const body = await request.json();
		const { name, course, email } = startRunSchema.parse(body);

		const db = locals.db;
		let playerId: string;
		let emailPendingVerification = false;

		if (email) {
			const existingPlayer = await db
				.select()
				.from(players)
				.where(eq(players.email, email))
				.limit(1);
			if (existingPlayer.length > 0) {
				playerId = existingPlayer[0].id;
				await db.update(players).set({ name, course }).where(eq(players.id, playerId));
			} else {
				const newPlayer = await db
					.insert(players)
					.values({ name, course, email, email_verified: false })
					.returning();
				playerId = newPlayer[0].id;
				emailPendingVerification = true;
			}
		} else {
			const newPlayer = await db.insert(players).values({ name, course }).returning();
			playerId = newPlayer[0].id;
		}

		const ipRaw = getClientAddress();
		const ipHashBuf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ipRaw));
		const ipHashHex = Array.from(new Uint8Array(ipHashBuf))
			.map((b) => b.toString(16).padStart(2, '0'))
			.join('');

		// Seed: random 32-bit unsigned integer (hex) for Mulberry32 RNG
		const seed = crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0');

		// Submit token: returned to client, only the hash is stored in DB
		const submitToken = crypto.randomUUID();
		const submitTokenHash = await hashToken(submitToken);

		const newRun = await db
			.insert(runs)
			.values({
				player_id: playerId,
				seed,
				engine_version: ENGINE_VERSION,
				tick_rate: TICK_RATE,
				config_json: JSON.stringify(DEFAULT_CONFIG),
				submit_token_hash: submitTokenHash,
				created_ip_hash: ipHashHex
			})
			.returning();

		return json({
			runId: newRun[0].id,
			playerId,
			seed,
			submitToken,
			config: DEFAULT_CONFIG,
			emailPendingVerification
		});
	} catch (err) {
		if (err instanceof z.ZodError) throw error(400, 'Invalid input');
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
