import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { players, runs } from '$lib/server/db/schema';
import { eq, gt, and } from 'drizzle-orm';

const querySchema = z.object({
	runId: z.uuid()
});

export async function GET({ url, locals }) {
	const runId = url.searchParams.get('runId');
	if (!runId) throw error(400, 'runId required');

	try {
		querySchema.parse({ runId });

		const db = locals.db;
		const runData = await db.select().from(runs).where(eq(runs.id, runId)).limit(1);

		if (runData.length === 0) throw error(400, 'Run not found');

		const run = runData[0];
		if (!run.player_id) throw error(400, 'Run has no associated player');

		const player = await db.select().from(players).where(eq(players.id, run.player_id)).limit(1);
		if (player.length === 0) throw error(500, 'Player not found');

		const playerData = player[0];

		const rankGeralCount = await db.$count(players, gt(players.best_score, playerData.best_score));
		const rankGeral = rankGeralCount + 1;

		let rankVerificado = null;
		if (playerData.email_verified) {
			const verifiedCount = await db.$count(
				players,
				and(gt(players.best_score, playerData.best_score), eq(players.email_verified, true))
			);
			rankVerificado = verifiedCount + 1;
		}

		return json({
			name: playerData.name,
			course: playerData.course,
			score: run.official_score ?? 0,
			bestScore: playerData.best_score,
			verified: playerData.email_verified,
			rankGeral,
			rankVerificado
		});
	} catch (err: unknown) {
		if (err instanceof z.ZodError) throw error(400, 'Invalid runId');
		if (err && typeof err === 'object' && 'status' in err) throw err;
		console.error(err);
		throw error(500, 'Internal server error');
	}
}
