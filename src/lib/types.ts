import type { Course } from './constants';

// ── Leaderboard ──────────────────────────────

export interface LeaderboardEntry {
  rank: number;
  name: string;
  course: Course;
  score: number;
  verified: boolean;
  runId?: string | null;
}

export interface CourseTop {
  course: Course;
  top: Array<{ rank: number; name: string; score: number; verified: boolean; runId?: string | null }>;
}

export interface LeaderboardResponse {
  mode: 'geral' | 'verificado';
  individual: LeaderboardEntry[];
  courses?: CourseTop[];
}

export interface MeResponse {
  name: string;
  course: Course;
  score: number;
  bestScore: number;
  verified: boolean;
  rankGeral: number;
  rankVerificado: number | null;
  runId?: string | null;
}

// ── Run ──────────────────────────────────────

export interface StartRunRequest {
  name: string;
  course: Course;
  email?: string;
}

export interface StartRunResponse {
  runId: string;
  playerId: string;
  emailPendingVerification: boolean;
}

export interface SubmitRunRequest {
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

// ── LeaderboardTable row (client component) ──

export interface TableRow {
  rank: number;
  playerName: string;
  course: string;
  score: number;
  verifiedInstitutionalEmail: boolean;
  runId?: string | null;
  publicIdentity?: {
    name?: string;
    email?: string;
    avatarUrl?: string;
  };
}
