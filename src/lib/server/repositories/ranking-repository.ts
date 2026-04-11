import type { Db } from '$lib/server/db/client';
import { accounts, accountEmails, runs } from '$lib/server/db/schema';
import { and, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { isUfopInstitutionalEmail } from '$lib/server/auth/institutional-email';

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
	validationStatus: 'validated';
};

export type RankedEntry = BaseRun & {
	verified: boolean;
	institutional: boolean;
	validationStatus: 'validated';
};

type AuthenticatedBestRunGrouping = 'account';

function sortLeaderboardEntries<T extends { score: number; finishedAt: string | null }>(
	entries: T[]
): T[] {
	return [...entries].sort((a, b) => {
		if (b.score !== a.score) return b.score - a.score;
		return (a.finishedAt ?? '').localeCompare(b.finishedAt ?? '');
	});
}

export function buildAuthenticatedBestRunKey(
	accountId: string,
	_leaderboardVersion: string,
	grouping: AuthenticatedBestRunGrouping
): string {
	return grouping === 'account' ? accountId : accountId;
}

export function resolveAuthenticatedBestRunGrouping(
	_leaderboardVersion?: string
): AuthenticatedBestRunGrouping {
	return 'account';
}

async function getPrimaryEmailMap(db: Db, accountIds: string[]) {
	if (accountIds.length === 0)
		return new Map<string, { verified: boolean; institutional: boolean }>();

	const rows = await db
		.select()
		.from(accountEmails)
		.where(and(inArray(accountEmails.account_id, accountIds), eq(accountEmails.is_primary, true)));

	return new Map(
		rows.map((row) => [
			row.account_id,
			{
				verified: row.is_verified,
				institutional: row.is_verified && isUfopInstitutionalEmail(row.email_normalized)
			}
		])
	);
}

async function getAuthenticatedBestRuns(
	db: Db,
	leaderboardVersion?: string,
	grouping: AuthenticatedBestRunGrouping = 'account'
): Promise<RankedEntry[]> {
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
		if (!row.account_id || row.official_score == null) continue;
		const key = buildAuthenticatedBestRunKey(row.account_id, row.leaderboard_version, grouping);
		if (bestRuns.has(key)) continue;

		bestRuns.set(key, {
			runId: row.id,
			playerId: row.account_id,
			name: row.leaderboard_name ?? 'Conta',
			course: row.leaderboard_course ?? 'desconhecido',
			score: row.official_score,
			engineVersion: row.engine_version,
			leaderboardVersion: row.leaderboard_version,
			finishedAt: row.finished_at,
			identityKind: 'authenticated',
			validationStatus: 'validated'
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
			institutional: false,
			validationStatus: 'validated'
		}));
}

function buildVersionClause(leaderboardVersion?: string) {
	return leaderboardVersion ? sql`and r.leaderboard_version = ${leaderboardVersion}` : sql.empty();
}

async function getSingleNumber(
	db: Db,
	query: ReturnType<typeof sql>,
	field: string
): Promise<number | null> {
	const row = await db.get<Record<string, number | null>>(query);
	const value = row?.[field];
	return typeof value === 'number' ? value : null;
}

export const RankingRepository = {
	async getArcadeEntries(db: Db, leaderboardVersion?: string): Promise<RankedEntry[]> {
		const authenticatedGrouping = resolveAuthenticatedBestRunGrouping(leaderboardVersion);
		const [anonymousRuns, authenticatedRuns] = await Promise.all([
			getAnonymousRuns(db, leaderboardVersion),
			getAuthenticatedBestRuns(db, leaderboardVersion, authenticatedGrouping)
		]);

		return sortLeaderboardEntries([...anonymousRuns, ...authenticatedRuns]);
	},

	async getRankedEntries(db: Db, leaderboardVersion?: string): Promise<RankedEntry[]> {
		return getAuthenticatedBestRuns(
			db,
			leaderboardVersion,
			resolveAuthenticatedBestRunGrouping(leaderboardVersion)
		);
	},

	async getInstitutionalEntries(
		db: Db,
		leaderboardVersion?: string,
		course?: string
	): Promise<RankedEntry[]> {
		const ranked = await getAuthenticatedBestRuns(
			db,
			leaderboardVersion,
			resolveAuthenticatedBestRunGrouping(leaderboardVersion)
		);
		return ranked.filter((entry) => entry.institutional && (!course || entry.course === course));
	},

	async getTopByIds(db: Db, ids: string[], leaderboardVersion?: string): Promise<RankedEntry[]> {
		if (ids.length === 0) return [];
		const ranked = await getAuthenticatedBestRuns(db, leaderboardVersion);
		return ranked.filter((entry) => entry.playerId && ids.includes(entry.playerId));
	},

	async getRankForPlayer(
		db: Db,
		playerId: string,
		leaderboardVersion?: string
	): Promise<number | null> {
		return getSingleNumber(
			db,
			sql`
				with best_auth as (
					select
						r.account_id,
						r.official_score,
						r.finished_at,
						row_number() over (
							partition by r.account_id
							order by r.official_score desc, r.finished_at asc
						) as best_row
					from runs r
					where
						r.status = 'validated'
						and r.identity_kind = 'authenticated'
						and r.account_id is not null
						${buildVersionClause(leaderboardVersion)}
				),
				ranked as (
					select
						account_id,
						row_number() over (order by official_score desc, finished_at asc) as rank
					from best_auth
					where best_row = 1
				)
				select rank
				from ranked
				where account_id = ${playerId}
			`,
			'rank'
		);
	},

	async getArcadeRankForRun(
		db: Db,
		runId: string,
		leaderboardVersion?: string
	): Promise<number | null> {
		return getSingleNumber(
			db,
			sql`
				with best_auth as (
					select
						r.id,
						r.account_id,
						r.official_score,
						r.finished_at,
						row_number() over (
							partition by r.account_id
							order by r.official_score desc, r.finished_at asc
						) as best_row
					from runs r
					where
						r.status = 'validated'
						and r.identity_kind = 'authenticated'
						and r.account_id is not null
						${buildVersionClause(leaderboardVersion)}
				),
				arcade_source as (
					select
						r.id,
						r.official_score,
						r.finished_at
					from runs r
					where
						r.status = 'validated'
						and r.identity_kind = 'anonymous'
						${buildVersionClause(leaderboardVersion)}
					union all
					select
						id,
						official_score,
						finished_at
					from best_auth
					where best_row = 1
				),
				ranked as (
					select
						id,
						row_number() over (order by official_score desc, finished_at asc) as rank
					from arcade_source
				)
				select rank
				from ranked
				where id = ${runId}
			`,
			'rank'
		);
	},

	async getInstitutionalRankForPlayer(
		db: Db,
		playerId: string,
		leaderboardVersion?: string
	): Promise<number | null> {
		return getSingleNumber(
			db,
			sql`
				with best_auth as (
					select
						r.account_id,
						r.official_score,
						r.finished_at,
						row_number() over (
							partition by r.account_id
							order by r.official_score desc, r.finished_at asc
						) as best_row
					from runs r
					where
						r.status = 'validated'
						and r.identity_kind = 'authenticated'
						and r.account_id is not null
						${buildVersionClause(leaderboardVersion)}
				),
				institutional as (
					select
						ba.account_id,
						row_number() over (order by ba.official_score desc, ba.finished_at asc) as rank
					from best_auth ba
					inner join account_emails ae on ae.account_id = ba.account_id
					where
						ba.best_row = 1
						and ae.is_primary = true
						and ae.is_verified = true
						and (ae.email_normalized like '%@ufop.edu.br' or ae.email_normalized like '%.ufop.edu.br')
				)
				select rank
				from institutional
				where account_id = ${playerId}
			`,
			'rank'
		);
	},

	async getBestScoreForPlayer(
		db: Db,
		playerId: string,
		leaderboardVersion?: string
	): Promise<number | null> {
		return getSingleNumber(
			db,
			sql`
				select r.official_score as score
				from runs r
				where
					r.status = 'validated'
					and r.identity_kind = 'authenticated'
					and r.account_id = ${playerId}
					${buildVersionClause(leaderboardVersion)}
				order by r.official_score desc, r.finished_at asc
				limit 1
			`,
			'score'
		);
	},

	async getEmailStateForPlayer(
		db: Db,
		playerId: string
	): Promise<{ verified: boolean; institutional: boolean }> {
		const emailMap = await getPrimaryEmailMap(db, [playerId]);
		return emailMap.get(playerId) ?? { verified: false, institutional: false };
	},

	async getPublicPlayerCount(db: Db): Promise<number> {
		const count = await db.$count(accounts);
		return count;
	}
};
