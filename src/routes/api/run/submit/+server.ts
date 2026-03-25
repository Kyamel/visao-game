import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { players, runs } from '$lib/server/db/schema';
import { eq, and, isNull, gt } from 'drizzle-orm';

const submitRunSchema = z.object({
	runId: z.uuid(),
	submitToken: z.uuid(),
	score: z.number().int().min(0),
	duration: z.number().int().min(0) // duration em ms
});

const MAX_POINTS_PER_SECOND = 500;
const MAX_DURATION_SECONDS = 1800;
const MAX_RUN_AGE_SECONDS = 7200;

async function hashToken(token: string): Promise<string> {
	const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
	return Array.from(new Uint8Array(buf))
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');
}

export async function POST({ request, locals }) {
	try {
		const body = await request.json();
		const { runId, submitToken, score, duration } = submitRunSchema.parse(body);

		const db = locals.db;
		const run = await db
			.select()
			.from(runs)
			.where(and(eq(runs.id, runId), isNull(runs.submitted_at)))
			.limit(1);

		if (run.length === 0) throw error(400, 'Invalid runId or already submitted');

		const runData = run[0];
		if (!runData.player_id) throw error(400, 'Run has no associated player');

		// Verifica submit token
		const tokenHash = await hashToken(submitToken);
		if (tokenHash !== runData.submit_token_hash) throw error(403, 'Invalid submit token');

		// Sanity checks básicos (re-execução da engine vem numa próxima fase)
		const durationSeconds = Math.floor(duration / 1000);
		if (score > durationSeconds * MAX_POINTS_PER_SECOND) return json({ accepted: false });
		if (durationSeconds > MAX_DURATION_SECONDS) return json({ accepted: false });

		const runAge = (Date.now() - new Date(runData.started_at).getTime()) / 1000;
		if (runAge > MAX_RUN_AGE_SECONDS) return json({ accepted: false });

		const now = new Date().toISOString();
		await db
			.update(runs)
			.set({
				status: 'submitted',
				official_score: score,
				official_duration_ticks: durationSeconds * runData.tick_rate,
				client_score: score,
				client_duration_ms: duration,
				submitted_at: now,
				end_reason: 'finished'
			})
			.where(eq(runs.id, runId));

		const player = await db
			.select()
			.from(players)
			.where(eq(players.id, runData.player_id))
			.limit(1);
		if (player.length === 0) throw error(500, 'Player not found');

		const playerData = player[0];
		const newBest = score > playerData.best_score;
		const finalBest = Math.max(playerData.best_score, score);

		await db
			.update(players)
			.set({ best_score: finalBest, play_count: playerData.play_count + 1, updated_at: now })
			.where(eq(players.id, runData.player_id));

		const rankGeralCount = await db.$count(players, gt(players.best_score, finalBest));

		return json({
			accepted: true,
			newBest,
			bestScore: finalBest,
			verified: playerData.email_verified,
			rankGeral: rankGeralCount + 1
		});
	} catch (err) {
		if (err instanceof z.ZodError) throw error(400, 'Invalid input');
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
