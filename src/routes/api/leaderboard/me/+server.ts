import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { db } from '$lib/server/db';
import { players, runs } from '$lib/server/db/schema';
import { eq, sql, gt, and } from 'drizzle-orm';

const querySchema = z.object({
	runId: z.string().uuid(),
});

export async function GET({ url }) {
	const runId = url.searchParams.get('runId');
	if (!runId) {
		throw error(400, 'runId required');
	}

	try {
		querySchema.parse({ runId });

		// Get run and player
		const runData = await db.select().from(runs).where(eq(runs.id, runId)).limit(1);

		if (runData.length === 0) {
			throw error(400, 'Run not found');
		}

		const player = await db.select().from(players).where(eq(players.id, runData[0].player_id)).limit(1);
		if (player.length === 0) {
			throw error(500, 'Player not found');
		}

		const playerData = player[0];

		// Rank geral
		const rankGeralCount = await db.$count(players, gt(players.best_score, playerData.best_score));
		const rankGeral = rankGeralCount + 1;

		// Rank verificado
		let rankVerificado = null;
		if (playerData.email_verified) {
			const verifiedRankCount = await db.$count(players, and(gt(players.best_score, playerData.best_score), eq(players.email_verified, true)));
			rankVerificado = verifiedRankCount + 1;
		}

		return json({
			name: playerData.name,
			course: playerData.course,
			score: runData[0].score,
			verified: playerData.email_verified,
			rankGeral,
			rankVerificado,
		});
	} catch (err) {
		if (err instanceof z.ZodError) {
			throw error(400, 'Invalid runId');
		}
		console.error(err);
		throw error(500, 'Internal server error');
	}
}