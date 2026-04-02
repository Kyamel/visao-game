import type { EngineConfig, InputFrame, RunEndReason } from '../lib/engine/types';

// Dados coletados na StartScene e passados para GameScene
export type StartFormData = {
  name: string;
  course: string;
  email?: string;
};

// Resposta da criação de run (server -> cliente)
export interface StartRunResponse {
  runId: string;
  seed: string;
  engineVersion: string;
  tickRate: number;
  config: EngineConfig;
  submitToken: string;
  startedAt: string;
}

// Dados passados de GameScene para GameOverScene
export interface GameOverData {
  score: number;          // Math.floor(frame.score) — apenas para exibição
  duration: number;       // segundos — apenas para exibição
  runId: string;
  submitToken: string;
  inputs: InputFrame[];
  finalTick: number;
  endReason: RunEndReason;
  invalidRun?: boolean;
  invalidReason?: string;
}

export interface GameHostCallbacks {
  onGameOver?: (data: GameOverData) => void;
}

// Payload do submit (cliente -> servidor)
export interface SubmitRunPayload {
  runId: string;
  submitToken: string;
  finalTick: number;
  inputs: InputFrame[];
  playerId?: string | null;
  playerInfo: {
    name: string;
    course: string;
    email?: string | null;
  };
  clientSummary: {
    score: number;
    durationMs: number;
    reason: RunEndReason;
  };
}

// Resposta do submit (servidor -> cliente)
export interface SubmitRunResponse {
  success: boolean;
  validated: boolean;
  result?: {
    score: number;
    rank: number;
    bestScore: number;
    newBest: boolean;
    reason: string;
    durationTicks: number;
    verified: boolean;
    playerId: string;
  };
}

// Dados de replay retornados pela API
export type ReplayData = {
  runId: string;
  seed: string;
  engineVersion: string;
  config: EngineConfig;
  inputs: InputFrame[];
  finalTick: number;
  score: number;
  endReason: RunEndReason;
  playerName: string | null;
  course: string | null;
};
