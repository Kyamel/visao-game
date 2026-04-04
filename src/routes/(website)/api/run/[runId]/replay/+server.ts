import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { resolveEngineDefinition } from '$lib/engine/registry';
import { createDb } from '$lib/server/db/client';
import { RunRepository } from '$lib/server/repositories/run-repository';
import { EndReason } from '$lib/engine/v-1.0.0/types';
import type { EngineConfig } from '$lib/engine/v-1.0.0/types';

export const GET: RequestHandler = async ({ params, platform }) => {
	const db = await createDb(platform);
	const { runId } = params;

	const run = await RunRepository.findById(db, runId);
	if (!run) throw error(404, 'Run not found');
	if (run.status !== 'validated') throw error(404, 'Replay not available');
	const engine = resolveEngineDefinition(run.engine_version);
	if (!engine || !engine.replaySupported) {
		throw error(409, `Replay unavailable for engine version ${run.engine_version}`);
	}

	const inputs = await RunRepository.findReplayInputs(db, runId);

	const config = JSON.parse(run.config_json) as EngineConfig;

	return json({
		runId: run.id,
		seed: run.seed,
		engineVersion: run.engine_version,
		config,
		inputs,
		finalTick: run.final_tick ?? 0,
		score: run.official_score ?? 0,
		endReason: run.end_reason ?? EndReason.Finished,
		playerName: run.leaderboard_name ?? null,
		course: run.leaderboard_course ?? null
	});
};
