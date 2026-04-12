/**
 * definition.ts — contract that every versioned engine must satisfy.
 *
 * Each engine version registers an object of this type in registry.ts.
 * Server-side validation, client sessions, and replay all go through
 * this interface so the rest of the code stays version-agnostic.
 */

import type { ReplaySession } from './replay';
import type { EngineSession } from './session';
import type {
	ChunkSimulationResult,
	EngineConfig,
	InputFrame,
	RunContext,
	SimulationResult
} from './types';

/** Self-contained descriptor for a single engine version. */
export type EngineDefinition<TCheckpoint = unknown> = {
	engineVersion: string;
	leaderboardVersion: string;
	displayName: string;
	replaySupported: boolean;
	defaultConfig: EngineConfig;
	createSession: (ctx: RunContext) => EngineSession;
	createReplaySession: (ctx: RunContext, inputs: InputFrame[], finalTick: number) => ReplaySession;
	simulate: (ctx: RunContext, inputs: InputFrame[], finalTick: number) => SimulationResult;
	createSessionFromCheckpoint?: (ctx: RunContext, checkpoint: TCheckpoint) => EngineSession;
	simulateChunk?: (
		ctx: RunContext,
		checkpoint: TCheckpoint | null,
		inputs: InputFrame[],
		toTick: number,
		initialButtons?: number
	) => ChunkSimulationResult;
};

export function defineEngine<TCheckpoint>(
	definition: EngineDefinition<TCheckpoint>
): EngineDefinition<TCheckpoint> {
	return definition;
}

export function eraseEngineCheckpointType<TCheckpoint>(
	definition: EngineDefinition<TCheckpoint>
): EngineDefinition {
	return definition as EngineDefinition;
}
