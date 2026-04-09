import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { RunRepository } from '$lib/server/repositories/run-repository';
import type { PaginatedRuns } from '$lib/server/dto/ranking.dto';

const MAX_PER_PAGE = 100;

export async function GET({ params, url, locals }) {
	const { playerId } = params;
	const page = Math.max(1, z.coerce.number().parse(url.searchParams.get('page') ?? '1'));
	const perPage = Math.min(MAX_PER_PAGE, Math.max(1, z.coerce.number().parse(url.searchParams.get('perPage') ?? '50')));
	const offset = (page - 1) * perPage;

	const [runs, total] = await Promise.all([
		RunRepository.findByPlayerId(locals.db, playerId, perPage, offset),
		RunRepository.countByPlayerId(locals.db, playerId)
	]);

	const result: PaginatedRuns = {
		runs: runs.map((run) => ({
			id: run.id,
			score: run.official_score ?? 0,
			durationSecs: Math.floor((run.official_duration_ticks ?? 0) / (run.tick_rate || 60)),
			endReason: run.end_reason ?? 'death',
			finishedAt: run.finished_at ?? run.submitted_at ?? run.started_at,
			engineVersion: run.engine_version,
			leaderboardVersion: run.leaderboard_version,
			leaderboardKind: run.identity_kind as 'anonymous' | 'authenticated'
		})),
		total,
		page,
		perPage
	};

	return json(result);
}
