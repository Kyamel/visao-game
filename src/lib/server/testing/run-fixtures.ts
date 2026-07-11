import { env } from 'cloudflare:test';
import { MAX_TICKS } from 'visao-engine/constants';
import { getCurrentEngineDefinition } from 'visao-engine/registry';
import type { InputFrame, RunContext, SimulationResult } from 'visao-engine/types';
import { hashIp, hashToken } from '$lib/server/antiabuse/fingerprint';
import { createDb, type Db } from '$lib/server/db/client';
import { RunRepository } from '$lib/server/repositories/run-repository';

export const TEST_IP = '203.0.113.7';

export const engine = getCurrentEngineDefinition();
export const TICK_RATE = engine.defaultConfig.tickRate;

/**
 * Seeds picked from a sweep of idle runs against the current engine. Both die
 * naturally, which is what `compareClaimToSimulation` requires — a run that is
 * still `running` at `finalTick` is reported as `finished` and rejected.
 */
export const SEED_SHORT_RUN = '0000000c'; // dies at tick 599 — under the 900-tick sync limit
export const SEED_LONG_RUN = '00000008'; // dies at tick 1302 — crosses into the queued path

/** Chunk boundary used by the chunked-run tests; well inside the 660-tick cap. */
export const CHUNK_SIZE = 600;

/**
 * Button 1 goes down at 550 and up at 700, so it is held across the tick-600
 * chunk boundary. Resuming chunk 1 without carrying `initialButtons` forward
 * would silently diverge from the monolithic simulation.
 *
 * With SEED_LONG_RUN this run dies at tick 1316, leaving room for two chunks
 * plus a 116-tick tail — under the 900-tick synchronous budget.
 */
export const HELD_BUTTON_INPUTS = [
	{ tick: 0, buttons: 0 },
	{ tick: 550, buttons: 1 },
	{ tick: 700, buttons: 0 }
];

export async function testDb(): Promise<Db> {
	return createDb({ env } as unknown as App.Platform);
}

export function runContext(runId: string, seed: string): RunContext {
	return {
		runId,
		seed,
		engineVersion: engine.engineVersion,
		config: { ...engine.defaultConfig }
	};
}

/**
 * Inserts a run directly so the test controls the seed. `/api/run/start` picks a
 * random one, which would make the death tick — and therefore whether the submit
 * takes the sync or queued path — vary per run.
 */
export async function seedRun(
	db: Db,
	options: { seed: string; status?: 'started' | 'receiving'; accountId?: string | null } = {
		seed: SEED_SHORT_RUN
	}
): Promise<{ runId: string; submitToken: string; seed: string; ctx: RunContext }> {
	const { seed, status = 'started', accountId = null } = options;
	const submitToken = crypto.randomUUID();

	const run = await RunRepository.create(db, {
		seed,
		engine_version: engine.engineVersion,
		leaderboard_version: engine.leaderboardVersion,
		tick_rate: TICK_RATE,
		config_json: JSON.stringify(engine.defaultConfig),
		submit_token_hash: await hashToken(submitToken),
		status,
		identity_kind: accountId ? 'authenticated' : 'anonymous',
		account_id: accountId,
		created_ip_hash: await hashIp(TEST_IP)
	});

	return { runId: run.id, submitToken, seed, ctx: runContext(run.id, seed) };
}

/** Replays `inputs` to the natural end of the run and returns the authoritative result. */
export function playToDeath(ctx: RunContext, inputs: InputFrame[]): SimulationResult {
	return engine.simulate(ctx, inputs, MAX_TICKS);
}

/** The exact summary the client must claim for a given authoritative result. */
export function claimFrom(result: SimulationResult) {
	return {
		score: result.score,
		durationMs: Math.floor(result.finalTick / TICK_RATE) * 1000,
		reason: result.reason as 'death' | 'timeout' | 'finished'
	};
}

export const ANONYMOUS_PROFILE = { name: 'Tester', course: 'nenhum' as const };
