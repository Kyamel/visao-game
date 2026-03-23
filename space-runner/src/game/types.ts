export type PowerUpType = 'shield' | 'double_fire' | 'double_score';

export interface RunResultPayload {
  playerName: string;
  email?: string;
  score: number;
  verifiedInstitutionalEmail: boolean;
}

export interface SaveScoreResponse {
  ok: boolean;
  rank: number;
  runId: string;
  message: string;
}
