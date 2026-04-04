import type { Db } from '$lib/server/db/client';
import { runs, runInputChunks } from '$lib/server/db/schema';
import type { InferSelectModel } from 'drizzle-orm';
import { eq, isNull, and, asc, desc, gte, isNotNull } from 'drizzle-orm';
import type { InputFrame } from '$lib/engine/types';

export type Run = InferSelectModel<typeof runs>;

export type CreateRunData = {
	seed: string;
	engine_version: string;
	tick_rate: number;
	config_json: string;
	submit_token_hash: string;
	player_id?: string | null;
	created_ip_hash?: string;
	user_agent?: string;
};

export type SubmitRunData = {
	official_score: number;
	official_duration_ticks: number;
	client_score: number;
	client_duration_ms: number;
	end_reason: string;
	final_tick: number;
	player_id: string;
	final_state_hash?: string;
};

export const RunRepository = {
	async findById(db: Db, id: string): Promise<Run | null> {
		const rows = await db.select().from(runs).where(eq(runs.id, id)).limit(1);
		return rows[0] ?? null;
	},

	async findPendingById(db: Db, id: string): Promise<Run | null> {
		const rows = await db
			.select()
			.from(runs)
			.where(and(eq(runs.id, id), isNull(runs.submitted_at)))
			.limit(1);
		return rows[0] ?? null;
	},

	async create(db: Db, data: CreateRunData): Promise<Run> {
		const rows = await db.insert(runs).values(data).returning();
		return rows[0];
	},

	async markSubmitted(db: Db, id: string, data: SubmitRunData): Promise<void> {
		const now = new Date().toISOString();
		await db
			.update(runs)
			.set({ status: 'validated', submitted_at: now, finished_at: now, ...data })
			.where(eq(runs.id, id));
	},

	async finalizeValidatedIfPending(db: Db, id: string, data: SubmitRunData): Promise<Run | null> {
		const now = new Date().toISOString();
		const rows = await db
			.update(runs)
			.set({ status: 'validated', submitted_at: now, finished_at: now, ...data })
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
			and(
				eq(runs.created_ip_hash, ipHash),
				isNotNull(runs.submitted_at),
				gte(runs.submitted_at, sinceIso)
			)
		);
	},

	async findByPlayerId(db: Db, playerId: string, limit = 50, offset = 0): Promise<Run[]> {
		return db
			.select()
			.from(runs)
			.where(and(eq(runs.player_id, playerId), eq(runs.status, 'validated')))
			.orderBy(desc(runs.finished_at))
			.limit(limit)
			.offset(offset);
	},

	async countByPlayerId(db: Db, playerId: string): Promise<number> {
		return db.$count(runs, and(eq(runs.player_id, playerId), eq(runs.status, 'validated')));
	},

	async getPlayerStats(db: Db, playerId: string): Promise<{ avgScore: number; totalTicks: number }> {
		const rows = await db
			.select()
			.from(runs)
			.where(and(eq(runs.player_id, playerId), eq(runs.status, 'validated')));
		if (rows.length === 0) return { avgScore: 0, totalTicks: 0 };
		const totalScore = rows.reduce((s, r) => s + (r.official_score ?? 0), 0);
		const totalTicks = rows.reduce((s, r) => s + (r.official_duration_ticks ?? 0), 0);
		return { avgScore: Math.round(totalScore / rows.length), totalTicks };
	},

	async findReplayInputs(db: Db, runId: string): Promise<InputFrame[]> {
		const chunks = await db
			.select()
			.from(runInputChunks)
			.where(eq(runInputChunks.run_id, runId))
			.orderBy(asc(runInputChunks.chunk_index));
		return chunks.flatMap((c) => JSON.parse(c.payload_json) as InputFrame[]);
	}
};
