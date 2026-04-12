import type { Course } from './constants';
import type { RunValidationStatus } from './server/dto/run.dto';

export type LeaderboardMode = 'arcade' | 'ranked' | 'institutional';
export type LeaderboardKind = 'anonymous' | 'authenticated';

export interface LeaderboardEntry {
	rank: number | null;
	playerId: string | null;
	name: string;
	course: Course;
	score: number;
	verified: boolean;
	institutional: boolean;
	runId: string;
	engineVersion: string;
	leaderboardVersion: string;
	leaderboardKind: LeaderboardKind;
	validationStatus: RunValidationStatus;
	isPlaying: boolean;
}

export interface LeaderboardResponse {
	mode: LeaderboardMode;
	version: string | null;
	availableVersions: string[];
	entries: LeaderboardEntry[];
	pendingEntries: LeaderboardEntry[];
	total: number;
	page: number;
	perPage: number;
}

export interface AuthPlayer {
	id: string;
	username: string;
	course: Course;
	email: string | null;
	emailVerified: boolean;
	institutional: boolean;
}

export interface AuthSessionResponse {
	authenticated: boolean;
	player: AuthPlayer | null;
	verificationEmailSent?: boolean;
}

export interface PlayerProfile {
	id: string;
	name: string;
	course: string;
	email: string | null;
	emailVerified: boolean;
	institutional: boolean;
	bestScore: number;
	avgScore: number;
	totalPlaytimeSecs: number;
	playCount: number;
	rankRanked: number | null;
	rankInstitutional: number | null;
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
	leaderboardVersion: string;
	leaderboardKind: LeaderboardKind;
	validationStatus: RunValidationStatus;
	institutional: boolean;
}

export interface PaginatedRuns {
	runs: RunHistoryEntry[];
	total: number;
	page: number;
	perPage: number;
}

export interface FollowingEntry extends LeaderboardEntry {
	followedAt: string;
}

export interface FollowerEntry extends LeaderboardEntry {
	followedAt: string;
	isFollowing: boolean;
}

export interface TableRow {
	rank: number | null;
	playerId: string | null;
	playerName: string;
	course: string;
	score: number;
	verified: boolean;
	institutional: boolean;
	runId: string;
	engineVersion: string;
	leaderboardVersion: string;
	leaderboardKind: LeaderboardKind;
	validationStatus: RunValidationStatus;
	isPlaying: boolean;
}
