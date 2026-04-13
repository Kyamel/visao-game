import type { Db } from '$lib/server/db/client';
import { RankingRepository } from '../repositories/ranking-repository';
import type { Run } from '../repositories/run-repository';
import type { SubmitRunResponse, SubmitRunResult } from '../dto/run.dto';

function buildPendingResult(run: Run, queueDepth: number): SubmitRunResult {
	return {
		runId: run.id,
		score: run.client_score ?? run.official_score ?? 0,
		arcadeRank: null,
		rankedRank: null,
		institutionalRank: null,
		bestRankedScore: null,
		reason: run.end_reason ?? 'death',
		durationTicks: run.final_tick ?? 0,
		verified: false,
		leaderboardKind: run.identity_kind === 'authenticated' ? 'authenticated' : 'anonymous',
		playerId: run.account_id ?? null,
		validationStatus:
			run.status === 'receiving'
				? 'receiving'
				: run.status === 'processing'
					? 'processing'
					: 'queued',
		queueDepth
	};
}

export function buildPendingSubmitResponse(run: Run, queueDepth: number): SubmitRunResponse {
	return {
		success: true,
		validated: false,
		result: buildPendingResult(run, queueDepth)
	};
}

export function buildFastValidatedSubmitResponse(run: Run): SubmitRunResponse {
	return {
		success: true,
		validated: true,
		result: {
			runId: run.id,
			score: run.official_score ?? 0,
			arcadeRank: null,
			rankedRank: null,
			institutionalRank: null,
			bestRankedScore: null,
			reason: run.end_reason ?? 'death',
			durationTicks: run.final_tick ?? 0,
			verified: false,
			leaderboardKind: run.identity_kind === 'authenticated' ? 'authenticated' : 'anonymous',
			playerId: run.account_id ?? null,
			validationStatus: 'validated',
			queueDepth: 0
		}
	};
}

export async function buildValidatedSubmitResponse(db: Db, run: Run): Promise<SubmitRunResponse> {
	const isAuthenticated = run.identity_kind === 'authenticated' && run.account_id;

	const [arcadeRank, rankedRank, institutionalRank, bestRankedScore, emailState] =
		await Promise.all([
			RankingRepository.getArcadeRankForRun(db, run.id),
			isAuthenticated ? RankingRepository.getRankForPlayer(db, run.account_id!) : null,
			isAuthenticated ? RankingRepository.getInstitutionalRankForPlayer(db, run.account_id!) : null,
			isAuthenticated ? RankingRepository.getBestScoreForPlayer(db, run.account_id!) : null,
			isAuthenticated ? RankingRepository.getEmailStateForPlayer(db, run.account_id!) : null
		]);

	if (isAuthenticated) {
		return {
			success: true,
			validated: true,
			result: {
				runId: run.id,
				score: run.official_score ?? 0,
				arcadeRank,
				rankedRank,
				institutionalRank,
				bestRankedScore,
				reason: run.end_reason ?? 'death',
				durationTicks: run.final_tick ?? 0,
				verified: emailState!.verified,
				leaderboardKind: 'authenticated',
				playerId: run.account_id!,
				validationStatus: 'validated',
				queueDepth: 0
			}
		};
	}

	return {
		success: true,
		validated: true,
		result: {
			runId: run.id,
			score: run.official_score ?? 0,
			arcadeRank,
			rankedRank: null,
			institutionalRank: null,
			bestRankedScore: null,
			reason: run.end_reason ?? 'death',
			durationTicks: run.final_tick ?? 0,
			verified: false,
			leaderboardKind: 'anonymous',
			playerId: null,
			validationStatus: 'validated',
			queueDepth: 0
		}
	};
}
