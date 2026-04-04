export type RankingEntry = {
	rank: number;
	playerId: string;
	name: string;
	course: string;
	score: number;
	verified: boolean;
	runId: string | null;
	engineVersion: string | null;
};

export type CourseRanking = {
	course: string;
	top: Array<{ rank: number; playerId: string; name: string; score: number; verified: boolean; runId: string | null; engineVersion: string | null }>;
};

export type LeaderboardResponse =
	| { mode: 'geral'; individual: RankingEntry[]; total: number; page: number; perPage: number }
	| { mode: 'verificado'; individual: RankingEntry[]; courses: CourseRanking[]; total: number; page: number; perPage: number };

export type MyRankResponse = {
	name: string;
	course: string;
	score: number;
	bestScore: number;
	verified: boolean;
	rankGeral: number;
	rankVerificado: number | null;
	runId: string | null;
	playerId: string;
};

export type PlayerProfile = {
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
};

export type RunHistoryEntry = {
	id: string;
	score: number;
	durationSecs: number;
	endReason: string;
	finishedAt: string;
	engineVersion: string;
};

export type PaginatedRuns = {
	runs: RunHistoryEntry[];
	total: number;
	page: number;
	perPage: number;
};

export type FollowingEntry = RankingEntry & { followedAt: string };

export type FollowingResponse = {
	following: FollowingEntry[];
	isFollowing: boolean;
};

export type FollowerEntry = RankingEntry & { followedAt: string; isFollowing: boolean };

export type FollowersResponse = {
	followers: FollowerEntry[];
};
