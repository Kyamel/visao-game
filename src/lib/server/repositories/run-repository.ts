import type { Db } from '$lib/server/db/client';
import { runs, runInputChunks } from '$lib/server/db/schema';
import type { InferSelectModel } from 'drizzle-orm';
import { eq, isNull, and, asc } from 'drizzle-orm';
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

	async saveInputChunk(db: Db, runId: string, inputs: InputFrame[]): Promise<void> {
		if (inputs.length === 0) return;
		await db.insert(runInputChunks).values({
			run_id: runId,
			chunk_index: 0,
			from_tick: inputs[0].tick,
			to_tick: inputs[inputs.length - 1].tick,
			input_count: inputs.length,
			payload_json: JSON.stringify(inputs)
		});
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
