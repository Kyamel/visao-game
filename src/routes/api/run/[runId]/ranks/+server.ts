import { error, json } from '@sveltejs/kit';
import { RunRepository } from '$lib/server/repositories/run-repository';
import { RankingRepository } from '$lib/server/repositories/ranking-repository';
import type { RunRanksResponse } from '$lib/server/dto/run.dto';

export async function GET({ params, locals }) {
	const run = await RunRepository.findById(locals.db, params.runId);
	if (!run) throw error(404, 'Run not found');

	if (run.status !== 'validated') {
		return json({ ready: false } satisfies RunRanksResponse);
	}

	const isAuthenticated = run.identity_kind === 'authenticated' && run.account_id;

	const [arcadeRank, rankedRank, institutionalRank, bestRankedScore, emailState] =
		await Promise.all([
			RankingRepository.getArcadeRankForRun(locals.db, run.id),
			isAuthenticated ? RankingRepository.getRankForPlayer(locals.db, run.account_id!) : null,
			isAuthenticated
				? RankingRepository.getInstitutionalRankForPlayer(locals.db, run.account_id!)
				: null,
			isAuthenticated ? RankingRepository.getBestScoreForPlayer(locals.db, run.account_id!) : null,
			isAuthenticated ? RankingRepository.getEmailStateForPlayer(locals.db, run.account_id!) : null
		]);

	return json({
		ready: true,
		arcadeRank,
		rankedRank,
		institutionalRank,
		bestRankedScore,
		verified: emailState?.verified ?? false
	} satisfies RunRanksResponse);
}
