import type { Db } from '$lib/server/db/client';
import { RunRepository } from '../repositories/run-repository';
import { hashIp, hashToken, generateSeed } from '../antiabuse/fingerprint';
import type { CreateRunInput } from '../validation/create-run.schema';
import type { CreateRunResponse } from '../dto/run.dto';
import { ENGINE_VERSION, TICK_RATE, WORLD_W, WORLD_H, PLAYER_LIVES, type EngineConfig } from '../engine/types';

const DEFAULT_CONFIG: EngineConfig = {
	tickRate: TICK_RATE,
	worldWidth: WORLD_W,
	worldHeight: WORLD_H,
	playerLives: PLAYER_LIVES
};

export async function createRunService(
	db: Db,
	_input: CreateRunInput,
	meta: { ip: string }
): Promise<CreateRunResponse> {
	const seed = generateSeed();
	const submitToken = crypto.randomUUID();
	const submitTokenHash = await hashToken(submitToken);
	const ipHash = await hashIp(meta.ip);

	const run = await RunRepository.create(db, {
		seed,
		engine_version: ENGINE_VERSION,
		tick_rate: TICK_RATE,
		config_json: JSON.stringify(DEFAULT_CONFIG),
		submit_token_hash: submitTokenHash,
		created_ip_hash: ipHash
	});

	return {
		runId: run.id,
		seed,
		engineVersion: ENGINE_VERSION,
		tickRate: TICK_RATE,
		config: DEFAULT_CONFIG,
		submitToken,
		startedAt: run.started_at
	} satisfies CreateRunResponse;
}
