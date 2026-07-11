import type { EngineDefinition } from './definition';
import {
	EndReason,
	type ChunkSimulationResult,
	type EngineConfig,
	type InputFrame,
	type RunContext,
	type SimulationResult
} from './types';
import type {
	FairplayCommandFrame,
	FairplayRngState,
	FairplayExecutableDefinition,
	FairplayRunContext,
	FairplaySimulationCheckpoint,
	FairplaySimulationResult,
	FairplayValidationDecision
} from 'fairplay-core/types';

/**
 * The engine embeds its Mulberry32 rng inside the world snapshot it returns as
 * `checkpoint`, and restores it from there — it never reads the Fairplay
 * checkpoint's own `rng` field. So that field is vestigial for this adapter, and
 * this sentinel documents it: the reproducible rng state lives in `state`, not
 * here. A game authored directly against fairplay-core would populate it.
 */
const EMBEDDED_RNG: FairplayRngState = { algorithm: 'mulberry32', state: 0 };

export const VISAO_GAME_ID = 'visao-game';

export type VisaoButtonCommand = {
	buttons: number;
};

export type VisaoFairplayClaim = {
	finalTick: number;
	score: number;
	reason: string;
	hash?: string;
};

export type VisaoFairplayResult = {
	finalTick: number;
	score: number;
	reason: SimulationResult['reason'] | ChunkSimulationResult['reason'];
	hash: string;
	killStats?: SimulationResult['killStats'];
};

export function inputFramesToFairplayCommands(
	inputs: readonly InputFrame[]
): FairplayCommandFrame<VisaoButtonCommand>[] {
	return inputs.map((input) => ({
		tick: input.tick,
		commands: [{ buttons: input.buttons }]
	}));
}

export function fairplayCommandsToInputFrames(
	inputs: readonly FairplayCommandFrame<VisaoButtonCommand>[]
): InputFrame[] {
	return inputs.map((input) => ({
		tick: input.tick,
		buttons: input.commands[0]?.buttons ?? 0
	}));
}

export function createVisaoFairplayExecutable(
	engine: EngineDefinition
): FairplayExecutableDefinition<
	VisaoButtonCommand,
	VisaoFairplayResult,
	VisaoFairplayClaim,
	EngineConfig,
	unknown
> {
	return {
		gameId: VISAO_GAME_ID,
		buildId: engine.engineVersion,
		protocolVersion: 1,
		tickRate: engine.defaultConfig.tickRate,
		defaultConfig: engine.defaultConfig,
		simulate(input) {
			const ctx = toEngineRunContext(input.context, engine);
			const frames = fairplayCommandsToInputFrames(input.inputs);
			const activeCommands = input.inputs.at(-1)?.commands ?? [];

			// Prefer the chunk path so the returned checkpoint carries the real
			// world state (rng included) and can be resumed. `engine.simulate` is
			// exactly this minus the checkpoint, so delegating loses nothing — it
			// only stops throwing away the resumable state, which was the bug.
			if (engine.simulateChunk) {
				const result = engine.simulateChunk(ctx, null, frames, input.finalTick, 0);
				return toFairplayResult(fullRunResult(result), {
					protocolVersion: 1,
					tick: result.finalTick,
					rng: EMBEDDED_RNG,
					state: result.checkpoint,
					activeCommands
				});
			}

			// Engine without chunk support: no resumable checkpoint is possible.
			const result = engine.simulate(ctx, frames, input.finalTick);
			return toFairplayResult(result, {
				protocolVersion: 1,
				tick: result.finalTick,
				rng: EMBEDDED_RNG,
				state: null,
				activeCommands
			});
		},
		simulateChunk: engine.simulateChunk
			? (input) => {
					const ctx = toEngineRunContext(input.context, engine);
					const result = engine.simulateChunk?.(
						ctx,
						input.checkpoint?.state ?? null,
						fairplayCommandsToInputFrames(input.inputs),
						input.toTick,
						input.initialCommands?.[0]?.buttons ?? input.checkpoint?.activeCommands[0]?.buttons ?? 0
					);

					if (!result) {
						throw new Error(`Engine ${engine.engineVersion} does not support chunk simulation`);
					}

					return toFairplayResult(result, {
						protocolVersion: 1,
						tick: result.finalTick,
						rng: EMBEDDED_RNG,
						state: result.checkpoint,
						activeCommands:
							input.inputs.at(-1)?.commands ??
							input.initialCommands ??
							input.checkpoint?.activeCommands ??
							[]
					});
				}
			: undefined,
		validateClaim(input) {
			return validateVisaoClaim(input.serverResult, input.clientClaim);
		}
	};
}

function toEngineRunContext(
	context: FairplayRunContext<EngineConfig>,
	engine: EngineDefinition
): RunContext {
	return {
		runId: context.runId,
		seed: context.seed,
		engineVersion: engine.engineVersion,
		config: context.config
	};
}

/**
 * A chunk result seen as a whole-run result: a run still `Running` at its final
 * tick is `Finished`, which is exactly what `engine.simulate` reports. This
 * keeps `simulate()` identical to the direct call even though it now goes
 * through the chunk path.
 */
function fullRunResult(result: ChunkSimulationResult): SimulationResult {
	return {
		finalTick: result.finalTick,
		score: result.score,
		reason: result.reason === EndReason.Running ? EndReason.Finished : result.reason,
		hash: result.hash,
		killStats: result.killStats
	};
}

function toFairplayResult(
	result: SimulationResult | ChunkSimulationResult,
	checkpoint: FairplaySimulationCheckpoint<unknown, VisaoButtonCommand>
): FairplaySimulationResult<VisaoFairplayResult, unknown, VisaoButtonCommand> {
	return {
		finalTick: result.finalTick,
		result: {
			finalTick: result.finalTick,
			score: result.score,
			reason: result.reason,
			hash: result.hash,
			killStats: result.killStats
		},
		events: [],
		checkpoint
	};
}

function validateVisaoClaim(
	serverResult: VisaoFairplayResult,
	clientClaim: VisaoFairplayClaim
): FairplayValidationDecision {
	if (clientClaim.finalTick !== serverResult.finalTick) {
		return { valid: false, reason: 'final_tick_mismatch' };
	}

	if (clientClaim.score !== serverResult.score) {
		return { valid: false, reason: 'score_mismatch' };
	}

	if (clientClaim.reason !== serverResult.reason) {
		return { valid: false, reason: 'reason_mismatch' };
	}

	if (clientClaim.hash && clientClaim.hash !== serverResult.hash) {
		return { valid: false, reason: 'hash_mismatch' };
	}

	return { valid: true };
}
