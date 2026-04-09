import { PLAYER_LIVES, TICK_RATE, WORLD_H, WORLD_W } from './constants';
import { simulate } from './core';
import { createReplaySession } from './replay';
import { createEngineSession } from './session';
import type { EngineDefinition } from '../definition';
import type { EngineConfig } from '../types';

export const ENGINE_VERSION = '1.2.1';

const defaultConfig = {
	tickRate: TICK_RATE,
	worldWidth: WORLD_W,
	worldHeight: WORLD_H,
	playerLives: PLAYER_LIVES
} satisfies EngineConfig;

export const engineV1_2_1Definition: EngineDefinition = {
	engineVersion: ENGINE_VERSION,
	leaderboardVersion: ENGINE_VERSION,
	displayName: `Engine v1.2.1 (${ENGINE_VERSION})`,
	replaySupported: true,
	defaultConfig,
	createSession: createEngineSession,
	createReplaySession,
	simulate
};
