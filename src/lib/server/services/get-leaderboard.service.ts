import { error } from '@sveltejs/kit';
import type { Db } from '$lib/server/db/client';
import { PlayerRepository } from '../repositories/player-repository';
import { RankingRepository } from '../repositories/ranking-repository';
import { RunRepository } from '../repositories/run-repository';
import { COURSES } from '$lib/constants';
import type { LeaderboardResponse, MyRankResponse } from '../dto/ranking.dto';

export async function getLeaderboardService(db: Db, mode: string): Promise<LeaderboardResponse> {
	if (mode === 'geral') {
		const data = await RankingRepository.getTopGeral(db);
		return {
			mode: 'geral',
			individual: data.map((p, i) => ({
				rank: i + 1,
				name: p.name,
				course: p.course,
				score: p.best_score,
				verified: Boolean(p.email_verified && p.email?.endsWith('@ufop.edu.br')),
				runId: p.bestRunId
			}))
		};
	}

	if (mode === 'verificado') {
		const data = await RankingRepository.getTopVerified(db);
		const individual = data.map((p, i) => ({
			rank: i + 1,
			name: p.name,
			course: p.course,
			score: p.best_score,
			verified: true as const,
			runId: p.bestRunId
		}));

		const courses = await Promise.all(
			COURSES.map(async (course) => {
				const top = await RankingRepository.getTopVerifiedByCourse(db, course);
				return {
					course,
					top: top.map((p, i) => ({
						rank: i + 1,
						name: p.name,
						score: p.best_score,
						verified: true as const,
						runId: p.bestRunId
					}))
				};
			})
		);

		return { mode: 'verificado', individual, courses };
	}

	throw error(400, `Invalid mode. Use geral or verificado`);
}

export async function getMyRankService(db: Db, runId: string): Promise<MyRankResponse> {
	const run = await RunRepository.findById(db, runId);
	if (!run) throw error(400, 'Run not found');
	if (!run.player_id) throw error(400, 'Run has no associated player');

	const player = await PlayerRepository.findById(db, run.player_id);
	if (!player) throw error(500, 'Player not found');

	const rankGeral = (await RankingRepository.countAboveScore(db, player.best_score)) + 1;

	let rankVerificado: number | null = null;
	if (player.email_verified) {
		rankVerificado = (await RankingRepository.countVerifiedAboveScore(db, player.best_score)) + 1;
	}

	return {
		name: player.name,
		course: player.course,
		score: run.official_score ?? 0,
		bestScore: player.best_score,
		verified: player.email_verified,
		rankGeral,
		rankVerificado,
		runId: runId
	};
}
