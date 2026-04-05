import type { Db } from '$lib/server/db/client';
import { runs, runInputChunks } from '$lib/server/db/schema';
import type { InferSelectModel } from 'drizzle-orm';
import { and, asc, desc, eq, gte, isNotNull, isNull } from 'drizzle-orm';
import type { InputFrame } from '$lib/engine/types';

export type Run = InferSelectModel<typeof runs>;

export type CreateRunData = {
	seed: string;
	engine_version: string;
	leaderboard_version: string;
	tick_rate: number;
	config_json: string;
	submit_token_hash: string;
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

export const RunRepository = {
	async findById(db: Db, id: string): Promise<Run | null> {
		const rows = await db.select().from(runs).where(eq(runs.id, id)).limit(1);
		return rows[0] ?? null;
	},

	async create(db: Db, data: CreateRunData): Promise<Run> {
		const rows = await db.insert(runs).values(data).returning();
		return rows[0];
	},

	async finalizeValidatedIfPending(db: Db, id: string, data: SubmitRunData): Promise<Run | null> {
		const now = new Date().toISOString();
		const rows = await db
			.update(runs)
			.set({
				status: 'validated',
				submitted_at: now,
				finished_at: now,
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
			.where(and(eq(runs.id, id), isNull(runs.submitted_at)))
			.returning();
		return rows[0] ?? null;
	},

	async saveInputChunk(db: Db, runId: string, inputs: InputFrame[]): Promise<void> {
		if (inputs.length === 0) return;
		await db
			.insert(runInputChunks)
			.values({
				run_id: runId,
				chunk_index: 0,
				from_tick: inputs[0].tick,
				to_tick: inputs[inputs.length - 1].tick,
				input_count: inputs.length,
				payload_json: JSON.stringify(inputs)
			})
			.onConflictDoNothing({
				target: [runInputChunks.run_id, runInputChunks.chunk_index]
			});
	},

	async countRecentStartsByIpHash(db: Db, ipHash: string, sinceIso: string): Promise<number> {
		return db.$count(runs, and(eq(runs.created_ip_hash, ipHash), gte(runs.started_at, sinceIso)));
	},

	async countRecentSubmissionsByIpHash(db: Db, ipHash: string, sinceIso: string): Promise<number> {
		return db.$count(
			runs,
			and(eq(runs.created_ip_hash, ipHash), isNotNull(runs.submitted_at), gte(runs.submitted_at, sinceIso))
		);
	},

	async findByPlayerId(db: Db, playerId: string, limit = 50, offset = 0): Promise<Run[]> {
		return db
			.select()
			.from(runs)
			.where(and(eq(runs.account_id, playerId), eq(runs.status, 'validated')))
			.orderBy(desc(runs.finished_at))
			.limit(limit)
			.offset(offset);
	},

	async countByPlayerId(db: Db, playerId: string): Promise<number> {
		return db.$count(runs, and(eq(runs.account_id, playerId), eq(runs.status, 'validated')));
	},

	async getPlayerStats(db: Db, playerId: string): Promise<{ avgScore: number; totalTicks: number; playCount: number }> {
		const rows = await db
			.select()
			.from(runs)
			.where(and(eq(runs.account_id, playerId), eq(runs.status, 'validated')));

		let totalScore = 0, totalTicks = 0;
		for (const row of rows) {
			totalScore += row.official_score ?? 0;
			totalTicks += row.official_duration_ticks ?? 0;
		}

		return {
			avgScore: rows.length > 0 ? Math.round(totalScore / rows.length) : 0,
			totalTicks,
			playCount: rows.length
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
			.select()
			.from(runs)
			.where(eq(runs.status, 'validated'))
			.orderBy(desc(runs.leaderboard_version));
		return Array.from(new Set(rows.map((row) => row.leaderboard_version)));
	}
};
