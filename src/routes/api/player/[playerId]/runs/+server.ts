import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { RunRepository } from '$lib/server/repositories/run-repository';
import { RankingRepository } from '$lib/server/repositories/ranking-repository';
import type { PaginatedRuns } from '$lib/server/dto/ranking.dto';
import { processRunValidationService } from '$lib/server/services/process-run-validation.service';

const MAX_PER_PAGE = 100;
const RECEIVING_STALE_MS = 10 * 60 * 1000;

export async function GET({ params, url, locals, platform }) {
	const { playerId } = params;
	const page = Math.max(1, z.coerce.number().parse(url.searchParams.get('page') ?? '1'));
	const perPage = Math.min(
		MAX_PER_PAGE,
		Math.max(1, z.coerce.number().parse(url.searchParams.get('perPage') ?? '50'))
	);
	const offset = (page - 1) * perPage;
	const includePending = locals.player?.id === playerId;

	await RunRepository.markStaleReceivingRuns(
		locals.db,
		new Date(Date.now() - RECEIVING_STALE_MS).toISOString()
	);

	const [runs, total, emailState] = await Promise.all([
		includePending
			? RunRepository.findVisibleByPlayerId(locals.db, playerId, perPage, offset)
			: RunRepository.findByPlayerId(locals.db, playerId, perPage, offset),
		includePending
			? RunRepository.countVisibleByPlayerId(locals.db, playerId)
			: RunRepository.countByPlayerId(locals.db, playerId),
		RankingRepository.getEmailStateForPlayer(locals.db, playerId)
	]);

	for (const run of runs) {
		if (run.status === 'queued' || run.status === 'processing') {
			platform?.ctx.waitUntil(processRunValidationService(locals.db, run.id));
		}
	}

	const result: PaginatedRuns = {
		runs: runs.map((run) => ({
			id: run.id,
			score: run.official_score ?? run.client_score ?? 0,
			durationSecs: Math.floor(
				(run.official_duration_ticks ?? run.final_tick ?? 0) / (run.tick_rate || 60)
			),
			endReason: run.end_reason ?? 'death',
			finishedAt: run.finished_at ?? run.submitted_at ?? run.started_at,
			engineVersion: run.engine_version,
			leaderboardVersion: run.leaderboard_version,
			leaderboardKind: run.identity_kind as 'anonymous' | 'authenticated',
			validationStatus:
				run.status === 'receiving'
					? 'receiving'
					: run.status === 'processing'
						? 'processing'
						: run.status === 'queued'
							? 'queued'
							: 'validated',
			institutional: emailState.institutional && run.identity_kind === 'authenticated'
		})),
		total,
		page,
		perPage
	};

	return json(result);
}
