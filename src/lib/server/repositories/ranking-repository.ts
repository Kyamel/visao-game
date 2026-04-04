import type { Db } from '$lib/server/db/client';
import { players, runs } from '$lib/server/db/schema';
import type { InferSelectModel } from 'drizzle-orm';
import { gt, and, eq, like, desc, inArray } from 'drizzle-orm';

export type Player = InferSelectModel<typeof players>;
export type PlayerWithRunMeta = Player & {
	bestRunId: string | null;
	bestRunEngineVersion: string | null;
};

const isUfop = and(eq(players.email_verified, true), like(players.email, '%@ufop.edu.br'));

/**
 * Para uma lista de jogadores, busca o run_id da melhor run validada de cada um.
 * Usa 2 queries no total (independente do tamanho da lista) — sem N+1.
 */
async function withBestRunIds(db: Db, list: Player[]): Promise<PlayerWithRunMeta[]> {
	if (list.length === 0) return [];

	const ids = list.map((p) => p.id);

	// Busca todas as runs validadas dos jogadores, ordenadas por score desc.
	// A primeira ocorrência de cada player_id é a melhor run.
	const validatedRuns = await db
		.select()
		.from(runs)
		.where(and(inArray(runs.player_id, ids), eq(runs.status, 'validated')))
		.orderBy(desc(runs.official_score));

	const bestRunByPlayer = new Map<string, { id: string; engineVersion: string | null }>();
	for (const r of validatedRuns) {
		if (r.player_id && !bestRunByPlayer.has(r.player_id)) {
			bestRunByPlayer.set(r.player_id, {
				id: r.id,
				engineVersion: r.engine_version
			});
		}
	}

	return list.map((p) => ({
		...p,
		bestRunId: bestRunByPlayer.get(p.id)?.id ?? null,
		bestRunEngineVersion: bestRunByPlayer.get(p.id)?.engineVersion ?? null
	}));
}

export const RankingRepository = {
	async countAboveScore(db: Db, score: number): Promise<number> {
		return db.$count(players, gt(players.best_score, score));
	},

	async countVerifiedAboveScore(db: Db, score: number): Promise<number> {
		return db.$count(players, and(isUfop, gt(players.best_score, score)));
	},

	async countGeral(db: Db): Promise<number> {
		return db.$count(players);
	},

	async countVerified(db: Db): Promise<number> {
		return db.$count(players, isUfop);
	},

	async getTopGeral(db: Db, limit = 50, offset = 0): Promise<PlayerWithRunMeta[]> {
		const top = await db
			.select()
			.from(players)
			.orderBy(desc(players.best_score))
			.limit(limit)
			.offset(offset);
		return withBestRunIds(db, top);
	},

	async getTopVerified(db: Db, limit = 50, offset = 0): Promise<PlayerWithRunMeta[]> {
		const top = await db
			.select()
			.from(players)
			.where(isUfop)
			.orderBy(desc(players.best_score))
			.limit(limit)
			.offset(offset);
		return withBestRunIds(db, top);
	},

	async getTopVerifiedByCourse(db: Db, course: string, limit = 5): Promise<PlayerWithRunMeta[]> {
		const top = await db
			.select()
			.from(players)
			.where(and(isUfop, eq(players.course, course)))
			.orderBy(desc(players.best_score))
			.limit(limit);
		return withBestRunIds(db, top);
	},

	async getTopByIds(db: Db, ids: string[], limit = 50): Promise<PlayerWithRunMeta[]> {
		if (ids.length === 0) return [];
		const top = await db
			.select()
			.from(players)
			.where(inArray(players.id, ids))
			.orderBy(desc(players.best_score))
			.limit(limit);
		return withBestRunIds(db, top);
	},

	async getRankGeral(db: Db, score: number): Promise<number> {
		return (await db.$count(players, gt(players.best_score, score))) + 1;
	}
};
