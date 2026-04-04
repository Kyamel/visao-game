import type { Course } from './constants';

// Leaderboard

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  name: string;
  course: Course;
  score: number;
  verified: boolean;
  runId?: string | null;
  engineVersion?: string | null;
}

export interface CourseTop {
  course: Course;
  top: Array<{ rank: number; playerId: string; name: string; score: number; verified: boolean; runId?: string | null; engineVersion?: string | null }>;
}

export interface LeaderboardResponse {
  mode: 'geral' | 'verificado';
  individual: LeaderboardEntry[];
  courses?: CourseTop[];
  total: number;
  page: number;
  perPage: number;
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
  playerId: string;
}

// Player profile

export interface PlayerProfile {
  id: string;
  name: string;
  course: string;
  verified: boolean;
  bestScore: number;
  avgScore: number;
  totalPlaytimeSecs: number;
  playCount: number;
  rankGeral: number;
  followerCount: number;
  isFollowing: boolean;
}

export interface RunHistoryEntry {
  id: string;
  score: number;
  durationSecs: number;
  endReason: string;
  finishedAt: string;
  engineVersion: string;
}

export interface PaginatedRuns {
  runs: RunHistoryEntry[];
  total: number;
  page: number;
  perPage: number;
}

// Following

export interface FollowingEntry extends LeaderboardEntry {
  followedAt: string;
}

export interface FollowerEntry extends LeaderboardEntry {
  followedAt: string;
  isFollowing: boolean;
}

// Run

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

// LeaderboardTable row (client component)

export interface TableRow {
  rank: number;
  playerId?: string;
  playerName: string;
  course: string;
  score: number;
  verifiedInstitutionalEmail: boolean;
  runId?: string | null;
  engineVersion?: string | null;
  publicIdentity?: {
    name?: string;
    email?: string;
    avatarUrl?: string;
  };
}
