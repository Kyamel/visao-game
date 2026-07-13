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
	month: string | null;
	availableVersions: string[];
	availableMonths: string[];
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

export type RunHistorySort = 'recent' | 'score';

export interface PaginatedRuns {
	runs: RunHistoryEntry[];
	total: number;
	page: number;
	perPage: number;
	sort: RunHistorySort;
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

export enum RunRejectionReason {
	// Lifecycle
	Abandoned = 'abandoned',
	RunRejected = 'run_rejected',
	RunFinalizeFailed = 'run_finalize_failed',

	// Score sanity
	DurationTooLong = 'duration_too_long',
	RunExpired = 'run_expired',

	// Engine
	UnsupportedEngineVersion = 'unsupported_engine_version',

	// Input validation (full run)
	NoInputs = 'no_inputs',
	InvalidFinalTick = 'invalid_final_tick',
	NegativeTick = 'negative_tick',
	InputAfterFinalTick = 'input_after_final_tick',
	NonMonotonicTicks = 'non_monotonic_ticks',

	// Input validation (chunks)
	InputBeforeChunkStart = 'input_before_chunk_start',
	InputAfterChunkEnd = 'input_after_chunk_end',
	DuplicateChunk = 'duplicate_chunk',
	OutOfOrderChunk = 'out_of_order_chunk',
	ChunkGap = 'chunk_gap',
	ChunkTooLarge = 'chunk_too_large',
	ChunkResumeNotSupported = 'chunk_resume_not_supported',
	MissingPrevalidatedInputs = 'missing_prevalidated_inputs',
	InvalidChunkSimulation = 'invalid_chunk_simulation',
	ChunkFinalTickMismatch = 'chunk_final_tick_mismatch',
	RunEndedBeforeFinalSubmit = 'run_ended_before_final_submit',

	// Claim vs simulation
	SimulationNotTerminal = 'simulation_not_terminal',
	FinalTickMismatch = 'final_tick_mismatch',
	ScoreMismatch = 'score_mismatch',
	ReasonMismatch = 'reason_mismatch',
	DurationMismatch = 'duration_mismatch'
}
