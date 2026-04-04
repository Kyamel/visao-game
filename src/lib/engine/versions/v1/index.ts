import { ENGINE_VERSION } from '../../constants';
import { simulate } from '../../core';
import { createReplaySession } from '../../replay';
import { createEngineSession } from '../../session';
import type { EngineDefinition } from '../../definition';

export const engineV1Definition: EngineDefinition = {
	engineVersion: ENGINE_VERSION,
	leaderboardVersion: ENGINE_VERSION,
	displayName: `Engine v1 (${ENGINE_VERSION})`,
	replaySupported: true,
	createSession: (ctx) => createEngineSession(ctx),
	createReplaySession: (ctx, inputs, finalTick) => createReplaySession(ctx, inputs, finalTick),
	simulate: (ctx, inputs, finalTick) => simulate(ctx, inputs, finalTick)
};
