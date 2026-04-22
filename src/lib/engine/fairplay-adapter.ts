import type { EngineDefinition } from '$lib/engine/definition';
import type {
	ChunkSimulationResult,
	EngineConfig,
	InputFrame,
	RunContext,
	SimulationResult
} from '$lib/engine/types';
import type {
	FairplayCommandFrame,
	FairplayExecutableDefinition,
	FairplayRunContext,
	FairplaySimulationCheckpoint,
	FairplaySimulationResult,
	FairplayValidationDecision
} from '$lib/fairplay/types';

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
			const result = engine.simulate(
				ctx,
				fairplayCommandsToInputFrames(input.inputs),
				input.finalTick
			);

			return toFairplayResult(result, {
				protocolVersion: 1,
				tick: result.finalTick,
				rng: { algorithm: 'mulberry32', state: 1 },
				state: null,
				activeCommands: input.inputs.at(-1)?.commands ?? []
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
						rng: { algorithm: 'mulberry32', state: 1 },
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
