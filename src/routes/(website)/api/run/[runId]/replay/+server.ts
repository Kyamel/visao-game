import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { resolveEngineDefinition } from '$lib/engine/registry';
import { createDb } from '$lib/server/db/client';
import { RunRepository } from '$lib/server/repositories/run-repository';
import { PlayerRepository } from '$lib/server/repositories/player-repository';
import { EndReason } from '$lib/engine/types';
import type { EngineConfig } from '$lib/engine/types';

export const GET: RequestHandler = async ({ params, platform }) => {
	const db = createDb(platform);
	const { runId } = params;

	const run = await RunRepository.findById(db, runId);
	if (!run) throw error(404, 'Run not found');
	if (run.status !== 'validated') throw error(404, 'Replay not available');
	const engine = resolveEngineDefinition(run.engine_version);
	if (!engine || !engine.replaySupported) {
		throw error(409, `Replay unavailable for engine version ${run.engine_version}`);
	}

	const inputs = await RunRepository.findReplayInputs(db, runId);

	let playerName: string | null = null;
	let course: string | null = null;
	if (run.player_id) {
		const player = await PlayerRepository.findById(db, run.player_id);
		playerName = player?.name ?? null;
		course = player?.course ?? null;
	}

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
		playerName,
		course
	});
};
