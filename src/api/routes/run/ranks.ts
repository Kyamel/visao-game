import { error } from '@sveltejs/kit';
import { defineEndpoint } from '$api/endpoint';
import { runIdParamSchema, runRanksResponseSchema } from '$api/contracts/run';
import { RankingRepository } from '$lib/server/repositories/ranking-repository';
import { RunRepository } from '$lib/server/repositories/run-repository';

export const runRanks = defineEndpoint({
	method: 'GET',
	path: '/api/run/[runId]/ranks',
	tags: ['Run'],
	summary: 'The ranks a validated run earned',
	request: { params: runIdParamSchema },
	response: { schema: runRanksResponseSchema, description: 'Ranks, or not-ready.' },
	errors: { 404: 'Run not found.' },

	async handler({ params, event }) {
		const { db } = event.locals;
		const run = await RunRepository.findById(db, params.runId);
		if (!run) throw error(404, 'Run not found');

		if (run.status !== 'validated') return { ready: false as const };

		const isAuthenticated = run.identity_kind === 'authenticated' && run.account_id;
		const [arcadeRank, rankedRank, institutionalRank, bestRankedScore, emailState] =
			await Promise.all([
				RankingRepository.getArcadeRankForRun(db, run.id),
				isAuthenticated ? RankingRepository.getRankForPlayer(db, run.account_id!) : null,
				isAuthenticated
					? RankingRepository.getInstitutionalRankForPlayer(db, run.account_id!)
					: null,
				isAuthenticated ? RankingRepository.getBestScoreForPlayer(db, run.account_id!) : null,
				isAuthenticated ? RankingRepository.getEmailStateForPlayer(db, run.account_id!) : null
			]);

		return {
			ready: true as const,
			arcadeRank,
			rankedRank,
			institutionalRank,
			bestRankedScore,
			verified: emailState?.verified ?? false
		};
	}
});
