export type PowerUpType = 'shield' | 'double_fire' | 'double_score';

export type StartFormData = {
  name: string;
  course: string;
  email?: string;
};

export interface GameOverData {
  score: number;
  duration: number;
  runId: string;
  playerId: string;
  playerName: string;
  course: string;
  email?: string;
  emailPendingVerification: boolean;
}

export interface StartRunPayload {
  name: string;
  course: string;
  email?: string;
}

export interface StartRunResponse {
  runId: string;
  playerId: string;
  emailPendingVerification: boolean;
}

export interface SubmitRunPayload {
  runId: string;
  score: number;
  duration: number;
}

export interface SubmitRunResponse {
  accepted: boolean;
  newBest?: boolean;
  bestScore?: number;
  verified?: boolean;
  rankGeral?: number;
}
