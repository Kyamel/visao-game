import { PLAYER_LIVES, TICK_RATE, WORLD_H, WORLD_W } from './constants';
import { simulate, simulateChunk } from './core';
import { createReplaySession } from './replay';
import { createEngineSession, createEngineSessionFromCheckpoint } from './session';
import type { InputFrame, RunContext, WorldState } from './types';
import type { EngineDefinition } from '../definition';
import type { EngineConfig } from '../types';

export const ENGINE_VERSION = '1.2.1';

const defaultConfig = {
	tickRate: TICK_RATE,
	worldWidth: WORLD_W,
	worldHeight: WORLD_H,
	playerLives: PLAYER_LIVES
} satisfies EngineConfig;

function createSessionFromCheckpointCompat(ctx: RunContext, checkpoint: unknown) {
	return createEngineSessionFromCheckpoint(ctx, checkpoint as WorldState);
}

function simulateChunkCompat(
	ctx: RunContext,
	checkpoint: unknown | null,
	inputs: InputFrame[],
	toTick: number,
	initialButtons?: number
) {
	return simulateChunk(ctx, checkpoint as WorldState | null, inputs, toTick, initialButtons);
}

export const engineV1_2_1Definition: EngineDefinition = {
	engineVersion: ENGINE_VERSION,
	leaderboardVersion: ENGINE_VERSION,
	displayName: `Engine v1.2.1 (${ENGINE_VERSION})`,
	replaySupported: true,
	defaultConfig,
	createSession: createEngineSession,
	createSessionFromCheckpoint: createSessionFromCheckpointCompat,
	createReplaySession,
	simulate,
	simulateChunk: simulateChunkCompat
};
