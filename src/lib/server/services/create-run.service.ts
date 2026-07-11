import { error } from '@sveltejs/kit';
import type { Db } from '$lib/server/db/client';
import { getActiveEngineDefinition } from 'visao-engine/loader';
import { RunRepository } from '../repositories/run-repository';
import { hashIp, hashToken, generateSeed } from '../antiabuse/fingerprint';
import type { CreateRunInput } from '../antiabuse/create-run.schema';
import type { CreateRunResponse } from '../dto/run.dto';
import type { EngineConfig } from 'visao-engine/types';
import type { CurrentPlayer } from '../auth/current-player';

const MAX_STARTS_PER_MINUTE = 20;

/**
 * Creates a new run record in the database.
 * Selects the active engine version, generates a random seed, and returns
 * the run configuration the client needs to start the game.
 *
 * @throws 429 if the IP has exceeded the per-minute start limit.
 */
export async function createRunService(
	db: Db,
	_input: CreateRunInput,
	player: CurrentPlayer | null,
	meta: { ip: string }
): Promise<CreateRunResponse> {
	const engine = getActiveEngineDefinition();
	const defaultConfig: EngineConfig = { ...engine.defaultConfig };
	const seed = generateSeed();
	const submitToken = crypto.randomUUID();
	const submitTokenHash = await hashToken(submitToken);
	const ipHash = await hashIp(meta.ip);
	const recentStarts = await RunRepository.countRecentStartsByIpHash(
		db,
		ipHash,
		new Date(Date.now() - 60_000).toISOString()
	);

	if (recentStarts >= MAX_STARTS_PER_MINUTE) {
		throw error(429, 'Too many runs started. Please wait a bit.');
	}

	const run = await RunRepository.create(db, {
		seed,
		engine_version: engine.engineVersion,
		leaderboard_version: engine.leaderboardVersion,
		tick_rate: defaultConfig.tickRate,
		config_json: JSON.stringify(defaultConfig),
		submit_token_hash: submitTokenHash,
		status: player ? 'receiving' : 'started',
		identity_kind: player ? 'authenticated' : 'anonymous',
		account_id: player?.id ?? null,
		created_ip_hash: ipHash
	});

	return {
		runId: run.id,
		seed,
		engineVersion: engine.engineVersion,
		leaderboardVersion: engine.leaderboardVersion,
		tickRate: defaultConfig.tickRate,
		config: defaultConfig,
		submitToken,
		startedAt: run.started_at
	} satisfies CreateRunResponse;
}
