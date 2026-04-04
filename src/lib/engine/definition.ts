/**
 * definition.ts — contract that every versioned engine must satisfy.
 *
 * Each engine version registers an object of this type in registry.ts.
 * Server-side validation, client sessions, and replay all go through
 * this interface so the rest of the code stays version-agnostic.
 */

import type { ReplaySession } from './v-1.0.0/replay';
import type { EngineSession } from './v-1.0.0/session';
import type { InputFrame, RunContext, SimulationResult } from './v-1.0.0/types';

/** Self-contained descriptor for a single engine version. */
export type EngineDefinition = {
	engineVersion: string;
	leaderboardVersion: string;
	displayName: string;
	replaySupported: boolean;
	createSession: (ctx: RunContext) => EngineSession;
	createReplaySession: (
		ctx: RunContext,
		inputs: InputFrame[],
		finalTick: number
	) => ReplaySession;
	simulate: (ctx: RunContext, inputs: InputFrame[], finalTick: number) => SimulationResult;
};
