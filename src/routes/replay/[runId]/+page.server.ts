import type { PageServerLoad } from './$types';
import { resolveEngineDefinition } from 'visao-engine/registry';
import { createDb } from '$lib/server/db/client';
import { RunRepository } from '$lib/server/repositories/run-repository';

export const ssr = true;

export const load: PageServerLoad = async ({ params, platform }) => {
	const db = await createDb(platform);
	const run = await RunRepository.findById(db, params.runId);
	const engine = run ? resolveEngineDefinition(run.engine_version) : null;

	if (!run || run.status !== 'validated' || !engine?.replaySupported) {
		return { replayMeta: null };
	}

	return {
		replayMeta: {
			runId: run.id,
			score: run.official_score ?? 0,
			engineVersion: run.engine_version,
			playerName: run.leaderboard_name ?? null
		}
	};
};
