import type { Db } from '$lib/server/db/client';
import { runs } from '$lib/server/db/schema';
import type { InferSelectModel } from 'drizzle-orm';
import { eq, isNull, and } from 'drizzle-orm';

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
	}
};
