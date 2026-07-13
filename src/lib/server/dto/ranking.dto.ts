import type { RunValidationStatus } from './run.dto';

export type LeaderboardMode = 'arcade' | 'ranked' | 'institutional';

export type RankingEntry = {
	rank: number | null;
	playerId: string | null;
	name: string;
	course: string;
	score: number;
	verified: boolean;
	institutional: boolean;
	runId: string;
	engineVersion: string;
	leaderboardVersion: string;
	leaderboardKind: 'anonymous' | 'authenticated';
	validationStatus: RunValidationStatus;
	isPlaying: boolean;
};

export type LeaderboardResponse = {
	mode: LeaderboardMode;
	version: string | null;
	month: string | null;
	availableVersions: string[];
	availableMonths: string[];
	entries: RankingEntry[];
	pendingEntries: RankingEntry[];
	total: number;
	page: number;
	perPage: number;
};

export type MyRankResponse = {
	runId: string;
	playerId: string | null;
	arcadeRank: number | null;
	rankedRank: number | null;
	institutionalRank: number | null;
};

export type PlayerProfile = {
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
};

export type RunHistoryEntry = {
	id: string;
	score: number;
	durationSecs: number;
	endReason: string;
	finishedAt: string;
	engineVersion: string;
	leaderboardVersion: string;
	leaderboardKind: 'anonymous' | 'authenticated';
	validationStatus: RunValidationStatus;
	institutional: boolean;
};

export type RunHistorySort = 'recent' | 'score';

export type PaginatedRuns = {
	runs: RunHistoryEntry[];
	total: number;
	page: number;
	perPage: number;
	sort: RunHistorySort;
};

export type FollowingEntry = RankingEntry & { followedAt: string };

export type FollowingResponse = {
	following: FollowingEntry[];
};

export type FollowerEntry = RankingEntry & { followedAt: string; isFollowing: boolean };

export type FollowersResponse = {
	followers: FollowerEntry[];
};
