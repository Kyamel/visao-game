import type { EngineConfig } from 'visao-engine/types';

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

export type RunValidationStatus = 'receiving' | 'queued' | 'processing' | 'validated';

export type RunChunkResponse =
	| {
			success: false;
			reason: string;
	  }
	| {
			success: true;
			runId: string;
			acceptedChunkIndex: number;
			lastValidatedTick: number;
			validationStatus: 'receiving' | 'validated';
	  };

export type SubmitRunResult = {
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
	validationStatus: RunValidationStatus;
	queueDepth: number;
};

export type SubmitRunResponse =
	| { success: false; validated: false; reason: string }
	| {
			success: true;
			validated: boolean;
			result: SubmitRunResult;
	  };

export type RunRanksResponse =
	| { ready: false }
	| {
			ready: true;
			arcadeRank: number | null;
			rankedRank: number | null;
			institutionalRank: number | null;
			bestRankedScore: number | null;
			verified: boolean;
	  };
