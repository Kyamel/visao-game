import type { ReplaySession } from './replay';
import type { EngineSession } from './session';
import type { InputFrame, RunContext, SimulationResult } from './types';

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
