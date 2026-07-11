/**
 * Routes the game's authoritative validation through the Fairplay SaaS contract.
 *
 * The server never calls the engine directly for validation: it wraps the
 * resolved engine as a `FairplayExecutableDefinition` — the exact shape the
 * hosted validator consumes — and runs the game through that. This is what makes
 * visao-game a real client of fairplay-core rather than a project that merely
 * ships the SDK unused. Behaviour is identical (the executable is a faithful
 * wrapper over the engine), which the run-submit and chunk witnesses enforce.
 */

import {
	createVisaoFairplayExecutable,
	inputFramesToFairplayCommands,
	VISAO_GAME_ID,
	type VisaoButtonCommand
} from 'visao-engine/fairplay-adapter';
import type { EngineDefinition } from 'visao-engine/registry';
import type {
	ChunkSimulationResult,
	EngineConfig,
	InputFrame,
	RunContext,
	SimulationReason,
	SimulationResult
} from 'visao-engine/types';
import type { FairplayRunContext, FairplaySimulationCheckpoint } from 'fairplay-core/types';

const EMBEDDED_RNG = { algorithm: 'mulberry32' as const, state: 0 };

function toFairplayContext(ctx: RunContext): FairplayRunContext<EngineConfig> {
	return {
		runId: ctx.runId,
		gameId: VISAO_GAME_ID,
		buildId: ctx.engineVersion,
		seed: ctx.seed,
		config: ctx.config
	};
}

/**
 * Wraps a resolved engine so its `simulate`/`simulateChunk` run through the
 * Fairplay executable. Non-validation members (sessions, replay) pass straight
 * through — they are client-side and not part of the authoritative path.
 */
export function fairplayBackedEngine(engine: EngineDefinition): EngineDefinition {
	const executable = createVisaoFairplayExecutable(engine);

	const simulate = (ctx: RunContext, inputs: InputFrame[], finalTick: number): SimulationResult => {
		const out = executable.simulate({
			context: toFairplayContext(ctx),
			inputs: inputFramesToFairplayCommands(inputs),
			finalTick
		});
		return {
			finalTick: out.result.finalTick,
			score: out.result.score,
			reason: out.result.reason as SimulationReason,
			hash: out.result.hash,
			killStats: out.result.killStats
		};
	};

	const simulateChunk = engine.simulateChunk
		? (
				ctx: RunContext,
				checkpoint: unknown,
				inputs: InputFrame[],
				toTick: number,
				initialButtons = 0
			): ChunkSimulationResult => {
				const activeCommands: VisaoButtonCommand[] = [{ buttons: initialButtons }];
				const fairplayCheckpoint: FairplaySimulationCheckpoint<unknown, VisaoButtonCommand> | null =
					checkpoint == null
						? null
						: { protocolVersion: 1, tick: 0, rng: EMBEDDED_RNG, state: checkpoint, activeCommands };

				const out = executable.simulateChunk!({
					context: toFairplayContext(ctx),
					checkpoint: fairplayCheckpoint,
					inputs: inputFramesToFairplayCommands(inputs),
					toTick,
					initialCommands: activeCommands
				});

				return {
					finalTick: out.result.finalTick,
					score: out.result.score,
					reason: out.result.reason as ChunkSimulationResult['reason'],
					hash: out.result.hash,
					checkpoint: out.checkpoint.state,
					killStats: out.result.killStats
				};
			}
		: undefined;

	return { ...engine, simulate, simulateChunk };
}
