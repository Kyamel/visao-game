import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { players, runs } from '$lib/server/db/schema';
import { eq, and, isNull, gt } from 'drizzle-orm';

const submitRunSchema = z.object({
	runId: z.uuid(),
	score: z.number().int().min(0),
	duration: z.number().int().min(0)
});

const MAX_POINTS_PER_SECOND = 500;

export async function POST({ request, locals }) {
	try {
		const body = await request.json();
		const { runId, score, duration } = submitRunSchema.parse(body);

		const db = locals.db;
		const run = await db
			.select()
			.from(runs)
			.where(and(eq(runs.id, runId), isNull(runs.submitted_at)))
			.limit(1);

		if (run.length === 0) {
			throw error(400, 'Invalid runId or already submitted');
		}

		const runData = run[0];

		if (score > duration * MAX_POINTS_PER_SECOND) return json({ accepted: false });
		if (duration > 1800) return json({ accepted: false });
		const runAge = Math.floor(Date.now() / 1000) - runData.created_at;
		if (runAge > 7200) return json({ accepted: false });

		await db
			.update(runs)
			.set({ score, duration_seconds: duration, submitted_at: Math.floor(Date.now() / 1000) })
			.where(eq(runs.id, runId));

		const player = await db.select().from(players).where(eq(players.id, runData.player_id)).limit(1);
		if (player.length === 0) throw error(500, 'Player not found');

		const playerData = player[0];
		const newBest = score > playerData.best_score;
		const finalBest = Math.max(playerData.best_score, score);

		await db
			.update(players)
			.set({ best_score: finalBest, play_count: playerData.play_count + 1 })
			.where(eq(players.id, runData.player_id));

		// Calculate rank after updating best score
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
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
