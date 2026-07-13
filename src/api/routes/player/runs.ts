import { defineEndpoint } from '$api/endpoint';
import {
	paginatedRunsSchema,
	playerIdParamSchema,
	playerRunsQuerySchema
} from '$api/contracts/run';
import { RankingRepository } from '$lib/server/repositories/ranking-repository';
import { RunRepository } from '$lib/server/repositories/run-repository';
import { processRunValidationService } from '$lib/server/services/process-run-validation.service';
import type { RunValidationStatus } from '$lib/server/dto/run.dto';

const RECEIVING_STALE_MS = 10 * 60 * 1000;
const DEFAULT_TICK_RATE = 60;

function toValidationStatus(status: string): RunValidationStatus {
	if (status === 'receiving' || status === 'processing' || status === 'queued') return status;
	return 'validated';
}

export const playerRuns = defineEndpoint({
	method: 'GET',
	path: '/api/player/[playerId]/runs',
	tags: ['Player'],
	summary: 'A page of a player`s runs',
	request: { params: playerIdParamSchema, query: playerRunsQuerySchema },
	response: { schema: paginatedRunsSchema, description: 'A page of runs.' },

	async handler({ params, query, event }) {
		const { db, player: viewer } = event.locals;
		const { playerId } = params;
		const { page, perPage, sort } = query;
		const offset = (page - 1) * perPage;

		// The owner sees their still-validating runs; everyone else sees finished ones.
		const includePending = viewer?.id === playerId;

		await RunRepository.markStaleReceivingRuns(
			db,
			new Date(Date.now() - RECEIVING_STALE_MS).toISOString()
		);

		const [runs, total, emailState] = await Promise.all([
			includePending
				? RunRepository.findVisibleByPlayerId(db, playerId, perPage, offset, sort)
				: RunRepository.findByPlayerId(db, playerId, perPage, offset, sort),
			includePending
				? RunRepository.countVisibleByPlayerId(db, playerId)
				: RunRepository.countByPlayerId(db, playerId),
			RankingRepository.getEmailStateForPlayer(db, playerId)
		]);

		for (const run of runs) {
			if (run.status === 'queued' || run.status === 'processing') {
				event.platform?.ctx.waitUntil(processRunValidationService(db, run.id));
			}
		}

		return {
			runs: runs.map((run) => ({
				id: run.id,
				score: run.official_score ?? run.client_score ?? 0,
				durationSecs: Math.floor(
					(run.official_duration_ticks ?? run.final_tick ?? 0) /
						(run.tick_rate || DEFAULT_TICK_RATE)
				),
				endReason: run.end_reason ?? 'death',
				finishedAt: run.finished_at ?? run.submitted_at ?? run.started_at,
				engineVersion: run.engine_version,
				leaderboardVersion: run.leaderboard_version,
				leaderboardKind: run.identity_kind as 'anonymous' | 'authenticated',
				validationStatus: toValidationStatus(run.status),
				institutional: emailState.institutional && run.identity_kind === 'authenticated'
			})),
			total,
			page,
			perPage,
			sort
		};
	}
});
