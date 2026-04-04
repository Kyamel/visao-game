import { ENGINE_VERSION } from './constants';
import { createReplaySession } from './replay';
import { createEngineSession } from './session';
import { simulate } from './core';
import type { ReplaySession } from './replay';
import type { EngineSession } from './session';
import type { RunContext, InputFrame, SimulationResult } from './types';

export type EngineDefinition = {
  engineVersion: string;
  leaderboardVersion: string;
  displayName: string;
  replaySupported: boolean;
  createSession: (ctx: RunContext) => EngineSession;
  createReplaySession: (ctx: RunContext, inputs: InputFrame[], finalTick: number) => ReplaySession;
  simulate: (ctx: RunContext, inputs: InputFrame[], finalTick: number) => SimulationResult;
};

const currentEngine: EngineDefinition = {
  engineVersion: ENGINE_VERSION,
  leaderboardVersion: ENGINE_VERSION,
  displayName: `Engine ${ENGINE_VERSION}`,
  replaySupported: true,
  createSession: (ctx) => createEngineSession(ctx),
  createReplaySession: (ctx, inputs, finalTick) => createReplaySession(ctx, inputs, finalTick),
  simulate: (ctx, inputs, finalTick) => simulate(ctx, inputs, finalTick)
};

const engines = new Map<string, EngineDefinition>([[currentEngine.engineVersion, currentEngine]]);

export function getCurrentEngineDefinition(): EngineDefinition {
  return currentEngine;
}

export function resolveEngineDefinition(engineVersion: string): EngineDefinition | null {
  return engines.get(engineVersion) ?? null;
}
