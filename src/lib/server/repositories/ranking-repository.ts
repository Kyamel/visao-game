import type { Db } from '$lib/server/db/client';
import { accounts, accountEmails, runs } from '$lib/server/db/schema';
import { and, desc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { isUfopInstitutionalEmail } from '$lib/server/auth/institutional-email';

type LeaderboardMonthRange = { startIso: string; endIso: string };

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

export type AuthenticatedBestRunGrouping = 'account';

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

function sortLeaderboardEntries<T extends { score: number; finishedAt: string | null }>(
	entries: T[]
): T[] {
	return [...entries].sort((a, b) => {
		if (b.score !== a.score) return b.score - a.score;
		return (a.finishedAt ?? '').localeCompare(b.finishedAt ?? '');
	});
}

type LeaderboardPageRow = {
	total: number;
	id: string | null;
	account_id: string | null;
	leaderboard_name: string | null;
	leaderboard_course: string | null;
	official_score: number | null;
	engine_version: string | null;
	leaderboard_version: string | null;
	finished_at: string | null;
	identity_kind: 'anonymous' | 'authenticated';
	is_verified: number | null;
	email_normalized: string | null;
};

type LeaderboardPage = { entries: RankedEntry[]; total: number };

function mapPageRow(row: LeaderboardPageRow): RankedEntry {
	const verified = row.is_verified === 1;
	return {
		runId: row.id ?? '',
		playerId: row.account_id,
		name: row.leaderboard_name ?? (row.identity_kind === 'authenticated' ? 'Conta' : 'Anonimo'),
		course: row.leaderboard_course ?? 'desconhecido',
		score: row.official_score ?? 0,
		engineVersion: row.engine_version ?? '',
		leaderboardVersion: row.leaderboard_version ?? '',
		finishedAt: row.finished_at,
		identityKind: row.identity_kind,
		validationStatus: 'validated',
		verified,
		institutional:
			verified && !!row.email_normalized && isUfopInstitutionalEmail(row.email_normalized)
	};
}

function mapPage(rows: LeaderboardPageRow[]): LeaderboardPage {
	return {
		entries: rows.filter((row) => row.id !== null).map(mapPageRow),
		total: rows[0]?.total ?? 0
	};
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
	monthRange?: LeaderboardMonthRange
): Promise<RankedEntry[]> {
	const versionClause = buildVersionClause(leaderboardVersion);
	const monthClause = buildMonthClause(monthRange);

	const rows = await db.all<{
		id: string;
		account_id: string;
		leaderboard_name: string | null;
		leaderboard_course: string | null;
		official_score: number;
		engine_version: string;
		leaderboard_version: string;
		finished_at: string | null;
		is_verified: number | null;
		email_normalized: string | null;
	}>(sql`
		with best_auth as (
			select
				r.id,
				r.account_id,
				r.leaderboard_name,
				r.leaderboard_course,
				r.official_score,
				r.engine_version,
				r.leaderboard_version,
				r.finished_at,
				row_number() over (
					partition by r.account_id
					order by r.official_score desc, r.finished_at asc
				) as rn
			from runs r
			where
				r.status = 'validated'
				and r.identity_kind = 'authenticated'
				and r.account_id is not null
				and r.official_score is not null
				${versionClause}
				${monthClause}
		)
		select
			ba.id,
			ba.account_id,
			ba.leaderboard_name,
			ba.leaderboard_course,
			ba.official_score,
			ba.engine_version,
			ba.leaderboard_version,
			ba.finished_at,
			ae.is_verified,
			ae.email_normalized
		from best_auth ba
		left join account_emails ae
			on ae.account_id = ba.account_id
			and ae.is_primary = true
		where ba.rn = 1
		order by ba.official_score desc, ba.finished_at asc
	`);

	return rows.map((row) => {
		const verified = row.is_verified === 1;
		return {
			runId: row.id,
			playerId: row.account_id,
			name: row.leaderboard_name ?? 'Conta',
			course: row.leaderboard_course ?? 'desconhecido',
			score: row.official_score,
			engineVersion: row.engine_version,
			leaderboardVersion: row.leaderboard_version,
			finishedAt: row.finished_at,
			identityKind: 'authenticated' as const,
			validationStatus: 'validated' as const,
			verified,
			institutional:
				verified && !!row.email_normalized && isUfopInstitutionalEmail(row.email_normalized)
		};
	});
}

async function getAnonymousRuns(
	db: Db,
	leaderboardVersion?: string,
	monthRange?: LeaderboardMonthRange
): Promise<RankedEntry[]> {
	const where = [eq(runs.status, 'validated'), eq(runs.identity_kind, 'anonymous')];
	if (leaderboardVersion) where.push(eq(runs.leaderboard_version, leaderboardVersion));
	if (monthRange) {
		where.push(gte(runs.finished_at, monthRange.startIso), lt(runs.finished_at, monthRange.endIso));
	}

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

function buildMonthClause(monthRange?: LeaderboardMonthRange) {
	return monthRange
		? sql`and r.finished_at >= ${monthRange.startIso} and r.finished_at < ${monthRange.endIso}`
		: sql.empty();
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
	async getArcadeEntries(
		db: Db,
		leaderboardVersion?: string,
		monthRange?: LeaderboardMonthRange
	): Promise<RankedEntry[]> {
		const [anonymousRuns, authenticatedRuns] = await Promise.all([
			getAnonymousRuns(db, leaderboardVersion, monthRange),
			getAuthenticatedBestRuns(db, leaderboardVersion, monthRange)
		]);
		return sortLeaderboardEntries([...anonymousRuns, ...authenticatedRuns]);
	},

	async getRankedEntries(
		db: Db,
		leaderboardVersion?: string,
		monthRange?: LeaderboardMonthRange
	): Promise<RankedEntry[]> {
		return getAuthenticatedBestRuns(db, leaderboardVersion, monthRange);
	},

	async getInstitutionalEntries(
		db: Db,
		leaderboardVersion?: string,
		monthRange?: LeaderboardMonthRange,
		course?: string
	): Promise<RankedEntry[]> {
		const ranked = await getAuthenticatedBestRuns(db, leaderboardVersion, monthRange);
		return ranked.filter((entry) => entry.institutional && (!course || entry.course === course));
	},

	async getArcadeEntriesPaginated(
		db: Db,
		leaderboardVersion?: string,
		monthRange?: LeaderboardMonthRange,
		limit = 50,
		offset = 0
	): Promise<LeaderboardPage> {
		const vc = buildVersionClause(leaderboardVersion);
		const mc = buildMonthClause(monthRange);
		const rows = await db.all<LeaderboardPageRow>(sql`
			with best_auth as (
				select
					r.id, r.account_id, r.leaderboard_name, r.leaderboard_course,
					r.official_score, r.engine_version, r.leaderboard_version, r.finished_at,
					'authenticated' as identity_kind,
					row_number() over (
						partition by r.account_id
						order by r.official_score desc, r.finished_at asc
					) as rn
				from runs r
				where r.status = 'validated'
				  and r.identity_kind = 'authenticated'
				  and r.account_id is not null
				  and r.official_score is not null
				  ${vc}
				  ${mc}
			),
			pool as (
				select r.id, null as account_id, r.leaderboard_name, r.leaderboard_course,
					r.official_score, r.engine_version, r.leaderboard_version, r.finished_at,
					'anonymous' as identity_kind
				from runs r
				where r.status = 'validated'
				  and r.identity_kind = 'anonymous'
				  and r.official_score is not null
				  ${vc}
				  ${mc}
				union all
				select id, account_id, leaderboard_name, leaderboard_course,
					official_score, engine_version, leaderboard_version, finished_at, identity_kind
				from best_auth where rn = 1
			),
			counted as (
				select count(*) as total from pool
			),
			page as (
				select
					p.id, p.account_id, p.leaderboard_name, p.leaderboard_course,
					p.official_score, p.engine_version, p.leaderboard_version, p.finished_at,
					p.identity_kind,
					ae.is_verified, ae.email_normalized
				from pool p
				left join account_emails ae on ae.account_id = p.account_id and ae.is_primary = true
				order by p.official_score desc, p.finished_at asc
				limit ${limit} offset ${offset}
			)
			select counted.total, page.*
			from counted
			left join page on 1 = 1
		`);
		return mapPage(rows);
	},

	async getRankedEntriesPaginated(
		db: Db,
		leaderboardVersion?: string,
		monthRange?: LeaderboardMonthRange,
		limit = 50,
		offset = 0
	): Promise<LeaderboardPage> {
		const vc = buildVersionClause(leaderboardVersion);
		const mc = buildMonthClause(monthRange);
		const rows = await db.all<LeaderboardPageRow>(sql`
			with best_auth as (
				select
					r.id, r.account_id, r.leaderboard_name, r.leaderboard_course,
					r.official_score, r.engine_version, r.leaderboard_version, r.finished_at,
					'authenticated' as identity_kind,
					row_number() over (
						partition by r.account_id
						order by r.official_score desc, r.finished_at asc
					) as rn
				from runs r
				where r.status = 'validated'
				  and r.identity_kind = 'authenticated'
				  and r.account_id is not null
				  and r.official_score is not null
				  ${vc}
				  ${mc}
			),
			eligible as (
				select
					ba.id, ba.account_id, ba.leaderboard_name, ba.leaderboard_course,
					ba.official_score, ba.engine_version, ba.leaderboard_version, ba.finished_at,
					ba.identity_kind,
					ae.is_verified, ae.email_normalized
				from best_auth ba
				left join account_emails ae on ae.account_id = ba.account_id and ae.is_primary = true
				where ba.rn = 1
			),
			counted as (
				select count(*) as total from eligible
			),
			page as (
				select *
				from eligible
				order by official_score desc, finished_at asc
				limit ${limit} offset ${offset}
			)
			select counted.total, page.*
			from counted
			left join page on 1 = 1
		`);
		return mapPage(rows);
	},

	async getInstitutionalEntriesPaginated(
		db: Db,
		leaderboardVersion?: string,
		monthRange?: LeaderboardMonthRange,
		course?: string,
		limit = 50,
		offset = 0
	): Promise<LeaderboardPage> {
		const vc = buildVersionClause(leaderboardVersion);
		const mc = buildMonthClause(monthRange);
		const courseClause = course ? sql`and ba.leaderboard_course = ${course}` : sql.empty();
		const rows = await db.all<LeaderboardPageRow>(sql`
			with best_auth as (
				select
					r.id, r.account_id, r.leaderboard_name, r.leaderboard_course,
					r.official_score, r.engine_version, r.leaderboard_version, r.finished_at,
					'authenticated' as identity_kind,
					row_number() over (
						partition by r.account_id
						order by r.official_score desc, r.finished_at asc
					) as rn
				from runs r
				where r.status = 'validated'
				  and r.identity_kind = 'authenticated'
				  and r.account_id is not null
				  and r.official_score is not null
				  ${vc}
				  ${mc}
			),
			eligible as (
				select
					ba.id, ba.account_id, ba.leaderboard_name, ba.leaderboard_course,
					ba.official_score, ba.engine_version, ba.leaderboard_version, ba.finished_at,
					ba.identity_kind,
					ae.is_verified, ae.email_normalized
				from best_auth ba
				inner join account_emails ae on ae.account_id = ba.account_id and ae.is_primary = true
				where ba.rn = 1
				  and ae.is_verified = true
				  and (ae.email_normalized like '%@ufop.edu.br' or ae.email_normalized like '%.ufop.edu.br')
				  ${courseClause}
			),
			counted as (
				select count(*) as total from eligible
			),
			page as (
				select *
				from eligible
				order by official_score desc, finished_at asc
				limit ${limit} offset ${offset}
			)
			select counted.total, page.*
			from counted
			left join page on 1 = 1
		`);
		return mapPage(rows);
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
