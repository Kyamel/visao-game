import { error } from '@sveltejs/kit';
import { defineEndpoint } from '$api/endpoint';
import { replayResponseSchema, runIdParamSchema } from '$api/contracts/run';
import { EndReason, type EngineConfig } from 'visao-engine/types';
import { resolveEngineDefinition } from 'visao-engine/registry';
import { RunRepository } from '$lib/server/repositories/run-repository';

export const runReplay = defineEndpoint({
	method: 'GET',
	path: '/api/run/[runId]/replay',
	tags: ['Run'],
	summary: 'The seed, config and inputs needed to replay a validated run',
	request: { params: runIdParamSchema },
	response: { schema: replayResponseSchema, description: 'Replay payload.' },
	errors: { 404: 'Run not found or not replayable.', 409: 'Engine version has no replay.' },

	async handler({ params, event }) {
		const { db } = event.locals;
		const run = await RunRepository.findById(db, params.runId);
		if (!run) throw error(404, 'Run not found');
		if (run.status !== 'validated') throw error(404, 'Replay not available');

		const engine = resolveEngineDefinition(run.engine_version);
		if (!engine?.replaySupported) {
			throw error(409, `Replay unavailable for engine version ${run.engine_version}`);
		}

		const inputs = await RunRepository.findReplayInputs(db, params.runId);

		return {
			runId: run.id,
			seed: run.seed,
			engineVersion: run.engine_version,
			config: JSON.parse(run.config_json) as EngineConfig,
			inputs,
			finalTick: run.final_tick ?? 0,
			score: run.official_score ?? 0,
			endReason: (run.end_reason ?? EndReason.Finished) as
				| EndReason.Death
				| EndReason.Finished
				| EndReason.Timeout,
			playerName: run.leaderboard_name ?? null,
			course: run.leaderboard_course ?? null
		};
	}
});
