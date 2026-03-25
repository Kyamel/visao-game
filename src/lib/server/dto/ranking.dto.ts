export type RankingEntry = {
	rank: number;
	name: string;
	course: string;
	score: number;
	verified: boolean;
};

export type CourseRanking = {
	course: string;
	top: Array<{ rank: number; name: string; score: number; verified: boolean }>;
};

export type LeaderboardResponse =
	| { mode: 'geral'; individual: RankingEntry[] }
	| { mode: 'verificado'; individual: RankingEntry[]; courses: CourseRanking[] };

export type MyRankResponse = {
	name: string;
	course: string;
	score: number;
	bestScore: number;
	verified: boolean;
	rankGeral: number;
	rankVerificado: number | null;
};
