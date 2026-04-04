import type { Db } from '$lib/server/db/client';
import { players } from '$lib/server/db/schema';
import type { InferSelectModel } from 'drizzle-orm';
import { eq, sql } from 'drizzle-orm';

export type Player = InferSelectModel<typeof players>;

type CreatePlayerData = {
	name: string;
	course: string;
	email?: string | null;
	email_verified?: boolean;
};

export const PlayerRepository = {
	async findById(db: Db, id: string): Promise<Player | null> {
		const rows = await db.select().from(players).where(eq(players.id, id)).limit(1);
		return rows[0] ?? null;
	},

	async findByEmail(db: Db, email: string): Promise<Player | null> {
		const rows = await db.select().from(players).where(eq(players.email, email)).limit(1);
		return rows[0] ?? null;
	},

	async create(db: Db, data: CreatePlayerData): Promise<Player> {
		const rows = await db.insert(players).values(data).returning();
		return rows[0];
	},

	async updateProfile(db: Db, id: string, name: string, course: string): Promise<void> {
		await db
			.update(players)
			.set({ name, course, updated_at: new Date().toISOString() })
			.where(eq(players.id, id));
	},

	async updateBestScore(db: Db, id: string, bestScore: number, playCount: number): Promise<void> {
		await db
			.update(players)
			.set({ best_score: bestScore, play_count: playCount, updated_at: new Date().toISOString() })
			.where(eq(players.id, id));
	},

	async recordValidatedRun(db: Db, id: string, score: number): Promise<Player | null> {
		const now = new Date().toISOString();
		const rows = await db
			.update(players)
			.set({
				best_score: sql<number>`max(${players.best_score}, ${score})`,
				play_count: sql<number>`${players.play_count} + 1`,
				updated_at: now
			})
			.where(eq(players.id, id))
			.returning();
		return rows[0] ?? null;
	}
};
