import type { Db } from '$lib/server/db/client';
import { runs, runInputChunks, runValidationCheckpoints } from '$lib/server/db/schema';
import type { InferSelectModel } from 'drizzle-orm';
import { and, asc, desc, eq, gt, gte, inArray, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import type { InputFrame } from 'visao-engine/types';
import { RunRejectionReason } from '$lib/types';

export type Run = InferSelectModel<typeof runs>;
export type RunValidationCheckpoint = InferSelectModel<typeof runValidationCheckpoints>;
export type PendingRunStatus = 'queued' | 'processing';
export type RunHistorySort = 'recent' | 'score';
type LeaderboardMonthRange = { startIso: string; endIso: string };

export type CreateRunData = {
	seed: string;
	engine_version: string;
	leaderboard_version: string;
	tick_rate: number;
	config_json: string;
	submit_token_hash: string;
	status?: string;
	identity_kind?: 'anonymous' | 'authenticated';
	account_id?: string | null;
	created_ip_hash?: string;
	user_agent?: string;
};

export type SubmitRunData = {
	account_id?: string | null;
	identity_kind: 'anonymous' | 'authenticated';
	leaderboard_name: string;
	leaderboard_course: string;
	official_score: number;
	official_duration_ticks: number;
	client_score: number;
	client_duration_ms: number;
	end_reason: string;
	final_tick: number;
	final_state_hash?: string;
	input_count: number;
	kill_stats_json?: string | null;
};

export type QueueRunData = {
	account_id?: string | null;
	identity_kind: 'anonymous' | 'authenticated';
	leaderboard_name: string;
	leaderboard_course: string;
	client_score: number;
	client_duration_ms: number;
	end_reason: string;
	final_tick: number;
	input_count: number;
};

export type SaveCheckpointData = {
	run_id: string;
	chunk_index: number;
	from_tick: number;
	to_tick: number;
	score: number;
	end_reason: string;
	final_state_hash: string;
	world_snapshot_json: string;
};

export const RunRepository = {
	async findById(db: Db, id: string): Promise<Run | null> {
		const rows = await db.select().from(runs).where(eq(runs.id, id)).limit(1);
		return rows[0] ?? null;
	},

	async create(db: Db, data: CreateRunData): Promise<Run> {
		const rows = await db.insert(runs).values(data).returning();
		return rows[0];
	},

	async enqueueForValidationIfPending(db: Db, id: string, data: QueueRunData): Promise<Run | null> {
		const now = new Date().toISOString();
		const rows = await db
			.update(runs)
			.set({
				status: 'queued',
				submitted_at: now,
				validation_started_at: null,
				finished_at: null,
				validation_error: null,
				account_id: data.account_id ?? null,
				identity_kind: data.identity_kind,
				leaderboard_name: data.leaderboard_name,
				leaderboard_course: data.leaderboard_course,
				client_score: data.client_score,
				client_duration_ms: data.client_duration_ms,
				end_reason: data.end_reason,
				final_tick: data.final_tick,
				input_count: data.input_count
			})
			.where(and(eq(runs.id, id), isNull(runs.submitted_at)))
			.returning();
		return rows[0] ?? null;
	},

	async claimForValidation(db: Db, id: string, staleBeforeIso: string): Promise<Run | null> {
		const now = new Date().toISOString();
		const rows = await db
			.update(runs)
			.set({
				status: 'processing',
				validation_started_at: now
			})
			.where(
				and(
					eq(runs.id, id),
					or(
						eq(runs.status, 'queued'),
						and(eq(runs.status, 'processing'), lt(runs.validation_started_at, staleBeforeIso))
					)
				)
			)
			.returning();
		return rows[0] ?? null;
	},

	async finalizeValidatedIfPending(db: Db, id: string, data: SubmitRunData): Promise<Run | null> {
		const now = new Date().toISOString();
		const rows = await db
			.update(runs)
			.set({
				status: 'validated',
				finished_at: now,
				validation_error: null,
				account_id: data.account_id ?? null,
				identity_kind: data.identity_kind,
				leaderboard_name: data.leaderboard_name,
				leaderboard_course: data.leaderboard_course,
				official_score: data.official_score,
				official_duration_ticks: data.official_duration_ticks,
				client_score: data.client_score,
				client_duration_ms: data.client_duration_ms,
				end_reason: data.end_reason,
				final_tick: data.final_tick,
				final_state_hash: data.final_state_hash,
				input_count: data.input_count,
				kill_stats_json: data.kill_stats_json ?? null
			})
			.where(and(eq(runs.id, id), inArray(runs.status, ['queued', 'processing'])))
			.returning();
		return rows[0] ?? null;
	},

	async finalizeValidated(
		db: Db,
		id: string,
		data: SubmitRunData,
		submittedAt = new Date().toISOString()
	): Promise<Run | null> {
		const rows = await db
			.update(runs)
			.set({
				status: 'validated',
				submitted_at: submittedAt,
				finished_at: submittedAt,
				validation_error: null,
				account_id: data.account_id ?? null,
				identity_kind: data.identity_kind,
				leaderboard_name: data.leaderboard_name,
				leaderboard_course: data.leaderboard_course,
				official_score: data.official_score,
				official_duration_ticks: data.official_duration_ticks,
				client_score: data.client_score,
				client_duration_ms: data.client_duration_ms,
				end_reason: data.end_reason,
				final_tick: data.final_tick,
				final_state_hash: data.final_state_hash,
				input_count: data.input_count,
				kill_stats_json: data.kill_stats_json ?? null
			})
			.where(eq(runs.id, id))
			.returning();
		return rows[0] ?? null;
	},

	async markRejectedIfAwaitingValidation(db: Db, id: string, reason: string): Promise<Run | null> {
		const now = new Date().toISOString();
		const rows = await db
			.update(runs)
			.set({
				status: 'rejected',
				validation_error: reason,
				finished_at: now
			})
			.where(and(eq(runs.id, id), inArray(runs.status, ['queued', 'processing'])))
			.returning();
		return rows[0] ?? null;
	},

	async markRejected(
		db: Db,
		id: string,
		reason: string,
		submittedAt = new Date().toISOString()
	): Promise<Run | null> {
		const rows = await db
			.update(runs)
			.set({
				status: 'rejected',
				submitted_at: sql`coalesce(${runs.submitted_at}, ${submittedAt})`,
				validation_error: reason,
				finished_at: submittedAt
			})
			.where(eq(runs.id, id))
			.returning();
		return rows[0] ?? null;
	},

	async saveInputChunk(
		db: Db,
		runId: string,
		inputs: InputFrame[],
		chunkIndex = 0,
		fromTick?: number,
		toTick?: number
	): Promise<void> {
		const effectiveFromTick = fromTick ?? inputs[0]?.tick ?? 0;
		const effectiveToTick = toTick ?? inputs[inputs.length - 1]?.tick ?? effectiveFromTick;
		if (inputs.length === 0) return;
		await db
			.insert(runInputChunks)
			.values({
				run_id: runId,
				chunk_index: chunkIndex,
				from_tick: effectiveFromTick,
				to_tick: effectiveToTick,
				input_count: inputs.length,
				payload_json: JSON.stringify(inputs)
			})
			.onConflictDoNothing({
				target: [runInputChunks.run_id, runInputChunks.chunk_index]
			});
	},

	async countStoredInputFrames(db: Db, runId: string): Promise<number> {
		const rows = await db
			.select({ total: sql<number>`coalesce(sum(${runInputChunks.input_count}), 0)` })
			.from(runInputChunks)
			.where(eq(runInputChunks.run_id, runId));
		return rows[0]?.total ?? 0;
	},

	async saveCheckpoint(db: Db, data: SaveCheckpointData): Promise<void> {
		await db
			.insert(runValidationCheckpoints)
			.values(data)
			.onConflictDoNothing({
				target: [runValidationCheckpoints.run_id, runValidationCheckpoints.chunk_index]
			});
	},

	async findLatestCheckpoint(db: Db, runId: string): Promise<RunValidationCheckpoint | null> {
		const rows = await db
			.select()
			.from(runValidationCheckpoints)
			.where(eq(runValidationCheckpoints.run_id, runId))
			.orderBy(desc(runValidationCheckpoints.chunk_index))
			.limit(1);
		return rows[0] ?? null;
	},

	async findCheckpointByChunkIndex(
		db: Db,
		runId: string,
		chunkIndex: number
	): Promise<RunValidationCheckpoint | null> {
		const rows = await db
			.select()
			.from(runValidationCheckpoints)
			.where(
				and(
					eq(runValidationCheckpoints.run_id, runId),
					eq(runValidationCheckpoints.chunk_index, chunkIndex)
				)
			)
			.limit(1);
		return rows[0] ?? null;
	},

	async markChunkValidatedProgress(
		db: Db,
		runId: string,
		chunkIndex: number,
		tick: number
	): Promise<void> {
		await db
			.update(runs)
			.set({
				last_chunk_received_at: new Date().toISOString(),
				last_validated_chunk_index: chunkIndex,
				last_validated_tick: tick
			})
			.where(eq(runs.id, runId));
	},

	async countRecentStartsByIpHash(db: Db, ipHash: string, sinceIso: string): Promise<number> {
		return db.$count(runs, and(eq(runs.created_ip_hash, ipHash), gte(runs.started_at, sinceIso)));
	},

	async countRecentSubmissionsByIpHash(db: Db, ipHash: string, sinceIso: string): Promise<number> {
		return db.$count(
			runs,
			and(
				eq(runs.created_ip_hash, ipHash),
				isNotNull(runs.submitted_at),
				gte(runs.submitted_at, sinceIso)
			)
		);
	},

	async countPendingValidation(db: Db): Promise<number> {
		return db.$count(runs, inArray(runs.status, ['queued', 'processing']));
	},

	async findByPlayerId(
		db: Db,
		playerId: string,
		limit = 50,
		offset = 0,
		sort: RunHistorySort = 'recent'
	): Promise<Run[]> {
		return db
			.select()
			.from(runs)
			.where(and(eq(runs.account_id, playerId), eq(runs.status, 'validated')))
			.orderBy(
				...(sort === 'score'
					? [desc(runs.official_score), asc(runs.finished_at)]
					: [desc(runs.finished_at)])
			)
			.limit(limit)
			.offset(offset);
	},

	async findVisibleByPlayerId(
		db: Db,
		playerId: string,
		limit = 50,
		offset = 0,
		sort: RunHistorySort = 'recent'
	): Promise<Run[]> {
		const recentExpression = sql<string>`coalesce(${runs.finished_at}, ${runs.submitted_at}, ${runs.started_at})`;
		const scoreExpression = sql<number>`coalesce(${runs.official_score}, ${runs.client_score}, 0)`;

		return db
			.select()
			.from(runs)
			.where(
				and(
					eq(runs.account_id, playerId),
					inArray(runs.status, ['receiving', 'validated', 'queued', 'processing'])
				)
			)
			.orderBy(
				...(sort === 'score'
					? [desc(scoreExpression), desc(recentExpression)]
					: [desc(recentExpression)])
			)
			.limit(limit)
			.offset(offset);
	},

	async countByPlayerId(db: Db, playerId: string): Promise<number> {
		return db.$count(runs, and(eq(runs.account_id, playerId), eq(runs.status, 'validated')));
	},

	async countVisibleByPlayerId(db: Db, playerId: string): Promise<number> {
		return db.$count(
			runs,
			and(
				eq(runs.account_id, playerId),
				inArray(runs.status, ['receiving', 'validated', 'queued', 'processing'])
			)
		);
	},

	async getPlayerStats(
		db: Db,
		playerId: string
	): Promise<{ avgScore: number; totalTicks: number; playCount: number }> {
		const row = await db.get<{
			play_count: number;
			total_score: number;
			total_ticks: number;
		}>(sql`
			select
				count(*) as play_count,
				coalesce(sum(official_score), 0) as total_score,
				coalesce(sum(official_duration_ticks), 0) as total_ticks
			from runs
			where account_id = ${playerId}
			  and status = 'validated'
		`);

		const playCount = row?.play_count ?? 0;
		const totalScore = row?.total_score ?? 0;

		return {
			avgScore: playCount > 0 ? Math.round(totalScore / playCount) : 0,
			totalTicks: row?.total_ticks ?? 0,
			playCount
		};
	},

	async findReplayInputs(db: Db, runId: string): Promise<InputFrame[]> {
		const chunks = await db
			.select()
			.from(runInputChunks)
			.where(eq(runInputChunks.run_id, runId))
			.orderBy(asc(runInputChunks.chunk_index));
		return chunks.flatMap((chunk) => JSON.parse(chunk.payload_json) as InputFrame[]);
	},

	async listLeaderboardVersions(db: Db): Promise<string[]> {
		const rows = await db
			.selectDistinct({ version: runs.leaderboard_version })
			.from(runs)
			.where(eq(runs.status, 'validated'))
			.orderBy(desc(runs.leaderboard_version));
		return rows.map((r) => r.version);
	},

	async listLeaderboardMonths(db: Db): Promise<string[]> {
		const monthExpression = sql<string>`substr(${runs.finished_at}, 1, 7)`;
		const rows = await db
			.selectDistinct({ month: monthExpression })
			.from(runs)
			.where(and(eq(runs.status, 'validated'), isNotNull(runs.finished_at)))
			.orderBy(desc(monthExpression));
		return rows.map((r) => r.month);
	},

	async findPendingByPlayerId(
		db: Db,
		playerId: string,
		leaderboardVersion?: string,
		monthRange?: LeaderboardMonthRange,
		limit = 10
	): Promise<Run[]> {
		const where = [eq(runs.account_id, playerId), inArray(runs.status, ['queued', 'processing'])];
		if (leaderboardVersion) {
			where.push(eq(runs.leaderboard_version, leaderboardVersion));
		}
		if (monthRange) {
			const pendingAt = sql<string>`coalesce(${runs.finished_at}, ${runs.submitted_at}, ${runs.started_at})`;
			where.push(gte(pendingAt, monthRange.startIso), lt(pendingAt, monthRange.endIso));
		}

		return db
			.select()
			.from(runs)
			.where(and(...where))
			.orderBy(desc(runs.submitted_at), desc(runs.started_at))
			.limit(limit);
	},

	async hasReceivingRunByPlayerId(
		db: Db,
		playerId: string,
		leaderboardVersion?: string,
		monthRange?: LeaderboardMonthRange,
		activeAfterIso?: string
	): Promise<boolean> {
		const where = [eq(runs.account_id, playerId), eq(runs.status, 'receiving')];
		const receivingAt = sql<string>`coalesce(${runs.last_chunk_received_at}, ${runs.started_at})`;
		if (leaderboardVersion) {
			where.push(eq(runs.leaderboard_version, leaderboardVersion));
		}
		if (monthRange) {
			where.push(gte(receivingAt, monthRange.startIso), lt(receivingAt, monthRange.endIso));
		}
		if (activeAfterIso) {
			where.push(gt(receivingAt, activeAfterIso));
		}

		return (await db.$count(runs, and(...where))) > 0;
	},

	async markStaleReceivingRuns(db: Db, staleBeforeIso: string): Promise<void> {
		await db
			.update(runs)
			.set({
				status: 'rejected',
				validation_error: RunRejectionReason.Abandoned,
				finished_at: new Date().toISOString()
			})
			.where(
				and(
					eq(runs.status, 'receiving'),
					lt(sql`coalesce(${runs.last_chunk_received_at}, ${runs.started_at})`, staleBeforeIso)
				)
			);
	}
};
