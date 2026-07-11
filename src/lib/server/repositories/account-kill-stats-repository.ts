import type { Db } from '$lib/server/db/client';
import { accountKillStats } from '$lib/server/db/schema';
import { eq, sql } from 'drizzle-orm';
import type { KillStats } from 'visao-engine/types';
import { EnemyKind } from 'visao-engine/types';

export const AccountKillStatsRepository = {
	/**
	 * Acumula as estatísticas de kills de uma run na conta do jogador.
	 * Cria o registro se não existir (upsert).
	 */
	async accumulate(db: Db, accountId: string, stats: KillStats): Promise<void> {
		const k = stats.playerKills;
		await db
			.insert(accountKillStats)
			.values({
				account_id: accountId,
				fighter_kills: k[EnemyKind.Fighter] ?? 0,
				asteroid_kills: k[EnemyKind.Asteroid] ?? 0,
				golden_asteroid_kills: k[EnemyKind.GoldenAsteroid] ?? 0,
				kamikaze_kills: k[EnemyKind.Kamikaze] ?? 0,
				ghost_kills: k[EnemyKind.Ghost] ?? 0,
				boss_kills: k[EnemyKind.Boss] ?? 0,
				destroyer_kills: k[EnemyKind.Destroyer] ?? 0,
				kamikaze_boss_kills: stats.kamikazeBossKills,
				updated_at: new Date().toISOString()
			})
			.onConflictDoUpdate({
				target: accountKillStats.account_id,
				set: {
					fighter_kills: sql`${accountKillStats.fighter_kills} + ${k[EnemyKind.Fighter] ?? 0}`,
					asteroid_kills: sql`${accountKillStats.asteroid_kills} + ${k[EnemyKind.Asteroid] ?? 0}`,
					golden_asteroid_kills: sql`${accountKillStats.golden_asteroid_kills} + ${k[EnemyKind.GoldenAsteroid] ?? 0}`,
					kamikaze_kills: sql`${accountKillStats.kamikaze_kills} + ${k[EnemyKind.Kamikaze] ?? 0}`,
					ghost_kills: sql`${accountKillStats.ghost_kills} + ${k[EnemyKind.Ghost] ?? 0}`,
					boss_kills: sql`${accountKillStats.boss_kills} + ${k[EnemyKind.Boss] ?? 0}`,
					destroyer_kills: sql`${accountKillStats.destroyer_kills} + ${k[EnemyKind.Destroyer] ?? 0}`,
					kamikaze_boss_kills: sql`${accountKillStats.kamikaze_boss_kills} + ${stats.kamikazeBossKills}`,
					updated_at: new Date().toISOString()
				}
			});
	},

	async findByAccountId(db: Db, accountId: string) {
		const rows = await db
			.select()
			.from(accountKillStats)
			.where(eq(accountKillStats.account_id, accountId))
			.limit(1);
		return rows[0] ?? null;
	}
};
