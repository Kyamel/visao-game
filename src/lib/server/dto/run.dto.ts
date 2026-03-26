import type { EngineConfig } from '../engine/types';

export type CreateRunResponse = {
	runId: string;
	seed: string;
	engineVersion: string;
	tickRate: number;
	config: EngineConfig;
	submitToken: string;
	startedAt: string;
};

export type SubmitRunResponse =
	| { success: false; validated: false }
	| {
			success: true;
			validated: true;
			result: {
				score: number;
				rank: number;
				bestScore: number;
				newBest: boolean;
				reason: string;
				durationTicks: number;
				verified: boolean;
				playerId: string;
			};
	  };
