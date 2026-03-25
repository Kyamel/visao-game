import type { Db } from '$lib/server/db/client';
import { players } from '$lib/server/db/schema';
import type { InferSelectModel } from 'drizzle-orm';
import { gt, and, eq, like, desc } from 'drizzle-orm';

export type Player = InferSelectModel<typeof players>;

const isUfop = and(eq(players.email_verified, true), like(players.email, '%@ufop.edu.br'));

export const RankingRepository = {
	async countAboveScore(db: Db, score: number): Promise<number> {
		return db.$count(players, gt(players.best_score, score));
	},

	async countVerifiedAboveScore(db: Db, score: number): Promise<number> {
		return db.$count(players, and(isUfop, gt(players.best_score, score)));
	},

	async getTopGeral(db: Db, limit = 10): Promise<Player[]> {
		return db.select().from(players).orderBy(desc(players.best_score)).limit(limit);
	},

	async getTopVerified(db: Db, limit = 10): Promise<Player[]> {
		return db.select().from(players).where(isUfop).orderBy(desc(players.best_score)).limit(limit);
	},

	async getTopVerifiedByCourse(db: Db, course: string, limit = 5): Promise<Player[]> {
		return db
			.select()
			.from(players)
			.where(and(isUfop, eq(players.course, course)))
			.orderBy(desc(players.best_score))
			.limit(limit);
	}
};
