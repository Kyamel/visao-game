import { error } from '@sveltejs/kit';
import type { Db } from '$lib/server/db/client';
import { getActiveEngineDefinition } from '$lib/engine/loader';
import { RunRepository } from '../repositories/run-repository';
import { hashIp, hashToken, generateSeed } from '../antiabuse/fingerprint';
import type { CreateRunInput } from '../antiabuse/create-run.schema';
import type { CreateRunResponse } from '../dto/run.dto';
import { TICK_RATE, WORLD_W, WORLD_H, PLAYER_LIVES } from '$lib/engine/v-1.0.0/constants';
import type { EngineConfig } from '$lib/engine/v-1.0.0/types';

const MAX_STARTS_PER_MINUTE = 20;

const DEFAULT_CONFIG: EngineConfig = {
	tickRate: TICK_RATE,
	worldWidth: WORLD_W,
	worldHeight: WORLD_H,
	playerLives: PLAYER_LIVES
};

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
	meta: { ip: string }
): Promise<CreateRunResponse> {
	const engine = await getActiveEngineDefinition(db);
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
		tick_rate: TICK_RATE,
		config_json: JSON.stringify(DEFAULT_CONFIG),
		submit_token_hash: submitTokenHash,
		created_ip_hash: ipHash
	});

	return {
		runId: run.id,
		seed,
		engineVersion: engine.engineVersion,
		leaderboardVersion: engine.leaderboardVersion,
		tickRate: TICK_RATE,
		config: DEFAULT_CONFIG,
		submitToken,
		startedAt: run.started_at
	} satisfies CreateRunResponse;
}
