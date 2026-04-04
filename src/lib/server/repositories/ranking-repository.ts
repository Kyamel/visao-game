import type { Db } from '$lib/server/db/client';
import { accounts, accountEmails, runs } from '$lib/server/db/schema';
import { and, desc, eq, inArray, isNotNull } from 'drizzle-orm';

type BaseRun = {
	runId: string;
	playerId: string | null;
	name: string;
	course: string;
	score: number;
	engineVersion: string;
	leaderboardVersion: string;
	finishedAt: string | null;
	identityKind: 'anonymous' | 'authenticated';
};

export type RankedEntry = BaseRun & {
	verified: boolean;
	institutional: boolean;
};

function sortLeaderboardEntries<T extends { score: number; finishedAt: string | null }>(entries: T[]): T[] {
	return [...entries].sort((a, b) => {
		if (b.score !== a.score) return b.score - a.score;
		return (a.finishedAt ?? '').localeCompare(b.finishedAt ?? '');
	});
}

async function getPrimaryEmailMap(db: Db, accountIds: string[]) {
	if (accountIds.length === 0) return new Map<string, { verified: boolean; institutional: boolean }>();

	const rows = await db
		.select()
		.from(accountEmails)
		.where(and(inArray(accountEmails.account_id, accountIds), eq(accountEmails.is_primary, true)));

	return new Map(
		rows.map((row) => [
			row.account_id,
			{
				verified: row.is_verified,
				institutional: row.is_verified && row.email_normalized.endsWith('@ufop.edu.br')
			}
		])
	);
}

async function getAuthenticatedBestRuns(db: Db, leaderboardVersion?: string): Promise<RankedEntry[]> {
	const where = [
		eq(runs.status, 'validated'),
		eq(runs.identity_kind, 'authenticated'),
		isNotNull(runs.account_id)
	];
	if (leaderboardVersion) where.push(eq(runs.leaderboard_version, leaderboardVersion));

	const rows = await db
		.select()
		.from(runs)
		.where(and(...where))
		.orderBy(desc(runs.official_score), desc(runs.finished_at));

	const bestRuns = new Map<string, BaseRun>();
	for (const row of rows) {
		if (!row.account_id || bestRuns.has(row.account_id) || row.official_score == null) continue;
		bestRuns.set(row.account_id, {
			runId: row.id,
			playerId: row.account_id,
			name: row.leaderboard_name ?? 'Conta',
			course: row.leaderboard_course ?? 'desconhecido',
			score: row.official_score,
			engineVersion: row.engine_version,
			leaderboardVersion: row.leaderboard_version,
			finishedAt: row.finished_at,
			identityKind: 'authenticated'
		});
	}

	const hydrated = sortLeaderboardEntries(Array.from(bestRuns.values()));
	const emailMap = await getPrimaryEmailMap(
		db,
		hydrated.map((entry) => entry.playerId!).filter(Boolean)
	);

	return hydrated.map((entry) => {
		const emailState = entry.playerId ? emailMap.get(entry.playerId) : undefined;
		return {
			...entry,
			verified: emailState?.verified ?? false,
			institutional: emailState?.institutional ?? false
		};
	});
}

async function getAnonymousRuns(db: Db, leaderboardVersion?: string): Promise<RankedEntry[]> {
	const where = [eq(runs.status, 'validated'), eq(runs.identity_kind, 'anonymous')];
	if (leaderboardVersion) where.push(eq(runs.leaderboard_version, leaderboardVersion));

	const rows = await db
		.select()
		.from(runs)
		.where(and(...where))
		.orderBy(desc(runs.official_score), desc(runs.finished_at));

	return rows
		.filter((row) => row.official_score != null)
		.map((row) => ({
			runId: row.id,
			playerId: null,
			name: row.leaderboard_name ?? 'Anonimo',
			course: row.leaderboard_course ?? 'desconhecido',
			score: row.official_score ?? 0,
			engineVersion: row.engine_version,
			leaderboardVersion: row.leaderboard_version,
			finishedAt: row.finished_at,
			identityKind: 'anonymous' as const,
			verified: false,
			institutional: false
		}));
}

export const RankingRepository = {
	async getArcadeEntries(db: Db, leaderboardVersion?: string): Promise<RankedEntry[]> {
		const [anonymousRuns, authenticatedRuns] = await Promise.all([
			getAnonymousRuns(db, leaderboardVersion),
			getAuthenticatedBestRuns(db, leaderboardVersion)
		]);

		return sortLeaderboardEntries([...anonymousRuns, ...authenticatedRuns]);
	},

	async getRankedEntries(db: Db, leaderboardVersion?: string): Promise<RankedEntry[]> {
		return getAuthenticatedBestRuns(db, leaderboardVersion);
	},

	async getInstitutionalEntries(db: Db, leaderboardVersion?: string): Promise<RankedEntry[]> {
		const ranked = await getAuthenticatedBestRuns(db, leaderboardVersion);
		return ranked.filter((entry) => entry.institutional);
	},

	async getTopByIds(db: Db, ids: string[], leaderboardVersion?: string): Promise<RankedEntry[]> {
		if (ids.length === 0) return [];
		const ranked = await getAuthenticatedBestRuns(db, leaderboardVersion);
		return ranked.filter((entry) => entry.playerId && ids.includes(entry.playerId));
	},

	async getRankForPlayer(db: Db, playerId: string, leaderboardVersion?: string): Promise<number | null> {
		const ranked = await this.getRankedEntries(db, leaderboardVersion);
		const index = ranked.findIndex((entry) => entry.playerId === playerId);
		return index >= 0 ? index + 1 : null;
	},

	async getArcadeRankForRun(db: Db, runId: string, leaderboardVersion?: string): Promise<number | null> {
		const arcade = await this.getArcadeEntries(db, leaderboardVersion);
		const index = arcade.findIndex((entry) => entry.runId === runId);
		return index >= 0 ? index + 1 : null;
	},

	async getInstitutionalRankForPlayer(db: Db, playerId: string, leaderboardVersion?: string): Promise<number | null> {
		const institutional = await this.getInstitutionalEntries(db, leaderboardVersion);
		const index = institutional.findIndex((entry) => entry.playerId === playerId);
		return index >= 0 ? index + 1 : null;
	},

	async getPublicPlayerCount(db: Db): Promise<number> {
		const count = await db.$count(accounts);
		return count;
	}
};
