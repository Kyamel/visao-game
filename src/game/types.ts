import type { EngineConfig, InputFrame, RunEndReason } from '../lib/engine/v-1.0.0/types';

export type RunValidationStatus = 'receiving' | 'queued' | 'processing' | 'validated';

// Dados coletados na StartScene e passados para GameScene
export type StartFormData = {
	name: string;
	course: string;
	email?: string;
};

// Resposta da criação de run (server -> cliente)
export interface StartRunResponse {
	runId: string;
	seed: string;
	engineVersion: string;
	leaderboardVersion: string;
	tickRate: number;
	config: EngineConfig;
	submitToken: string;
	startedAt: string;
}

// Dados passados de GameScene para GameOverScene
export interface GameOverData {
	score: number; // Math.floor(frame.score) — apenas para exibição
	duration: number; // segundos — apenas para exibição
	runId: string;
	submitToken: string;
	inputs: InputFrame[];
	finalTick: number;
	endReason: RunEndReason;
	invalidRun?: boolean;
	invalidReason?: string;
	ghostBonus?: number;
	ghostBonusCount?: number;
}

export interface GameHostCallbacks {
	onGameOver?: (data: GameOverData) => void;
}

// Payload do submit (cliente -> servidor)
export interface SubmitRunPayload {
	runId: string;
	submitToken: string;
	finalTick: number;
	inputs: InputFrame[];
	anonymousProfile?: {
		name: string;
		course?: string;
	} | null;
	clientSummary: {
		score: number;
		durationMs: number;
		reason: RunEndReason;
	};
}

export interface SubmitRunChunkPayload {
	runId: string;
	submitToken: string;
	chunkIndex: number;
	fromTick: number;
	toTick: number;
	initialButtons: number;
	inputs: InputFrame[];
}

export interface SubmitRunChunkResponse {
	success: boolean;
	runId?: string;
	acceptedChunkIndex?: number;
	lastValidatedTick?: number;
	validationStatus?: 'receiving' | 'validated';
	reason?: string;
}

// Resposta do submit (servidor -> cliente)
export interface SubmitRunResponse {
	success: boolean;
	validated: boolean;
	reason?: string;
	result?: {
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
}

// Dados de replay retornados pela API
export type ReplayData = {
	runId: string;
	seed: string;
	engineVersion: string;
	config: EngineConfig;
	inputs: InputFrame[];
	finalTick: number;
	score: number;
	endReason: RunEndReason;
	playerName: string | null;
	course: string | null;
};
