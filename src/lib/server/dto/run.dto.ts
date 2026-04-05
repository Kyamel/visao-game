import type { EngineConfig } from '$lib/engine/types';

export type CreateRunResponse = {
	runId: string;
	seed: string;
	engineVersion: string;
	leaderboardVersion: string;
	tickRate: number;
	config: EngineConfig;
	submitToken: string;
	startedAt: string;
};

export type SubmitRunResponse =
	| { success: false; validated: false; reason: string }
	| {
			success: true;
			validated: true;
			result: {
				runId: string;
				score: number;
				arcadeRank: number | null;
				rankedRank: number | null;
				institutionalRank: number | null;
				bestRankedScore: number | null;
				reason: string;
				durationTicks: number;
				verified: boolean;
				leaderboardKind: 'anonymous' | 'authenticated';
				playerId: string | null;
			};
	  };
