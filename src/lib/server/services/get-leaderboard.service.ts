import { error } from '@sveltejs/kit';
import type { Db } from '$lib/server/db/client';
import { RankingRepository } from '../repositories/ranking-repository';
import { RunRepository } from '../repositories/run-repository';
import type {
	LeaderboardMode,
	LeaderboardResponse,
	MyRankResponse,
	RankingEntry
} from '../dto/ranking.dto';

const PER_PAGE = 50;

/** Returns the requested version, or `null` to mean "all leaderboard versions". */
function resolveLeaderboardVersion(version?: string | null): string | null {
	return version?.trim() || null;
}

function resolveLeaderboardMonth(month?: string | null) {
	const value = month?.trim() || null;
	if (!value) return { value: null, range: undefined };

	const [year, monthNumber] = value.split('-').map(Number);
	return {
		value,
		range: {
			startIso: new Date(Date.UTC(year, monthNumber - 1, 1)).toISOString(),
			endIso: new Date(Date.UTC(year, monthNumber, 1)).toISOString()
		}
	};
}

function annotatePlayingEntries(
	entries: RankingEntry[],
	currentPlayerId?: string | null,
	hasReceivingRun = false
): RankingEntry[] {
	if (!currentPlayerId || !hasReceivingRun) {
		return entries.map((entry) => ({ ...entry, isPlaying: false }));
	}

	return entries.map((entry) => ({
		...entry,
		isPlaying: entry.playerId === currentPlayerId && entry.leaderboardKind === 'authenticated'
	}));
}

/**
 * Fetches a paginated leaderboard for the given mode and version.
 * @param mode    - `'arcade'`, `'ranked'`, or `'institutional'`.
 * @param page    - one-based page number.
 * @param version - leaderboard version string; omit to include all versions.
 */
export async function getLeaderboardService(
	db: Db,
	mode: LeaderboardMode,
	page = 1,
	version?: string | null,
	month?: string | null,
	course?: string | null,
	currentPlayerId?: string | null
): Promise<LeaderboardResponse> {
	const leaderboardVersion = resolveLeaderboardVersion(version);
	const leaderboardFilter = leaderboardVersion ?? undefined;
	const leaderboardMonth = resolveLeaderboardMonth(month);
	const courseFilter = course?.trim() || undefined;
	const offset = (page - 1) * PER_PAGE;
	const RECEIVING_STALE_MS = 10 * 60 * 1000;
	const activeAfterIso = new Date(Date.now() - RECEIVING_STALE_MS).toISOString();

	const [page_data, availableVersions, availableMonths, pendingRuns, hasReceivingRun] =
		await Promise.all([
			mode === 'arcade'
				? RankingRepository.getArcadeEntriesPaginated(
						db,
						leaderboardFilter,
						leaderboardMonth.range,
						PER_PAGE,
						offset
					)
				: mode === 'ranked'
					? RankingRepository.getRankedEntriesPaginated(
							db,
							leaderboardFilter,
							leaderboardMonth.range,
							PER_PAGE,
							offset
						)
					: mode === 'institutional'
						? RankingRepository.getInstitutionalEntriesPaginated(
								db,
								leaderboardFilter,
								leaderboardMonth.range,
								courseFilter,
								PER_PAGE,
								offset
							)
						: Promise.reject(error(400, 'Invalid leaderboard mode.')),
			RunRepository.listLeaderboardVersions(db),
			RunRepository.listLeaderboardMonths(db),
			currentPlayerId
				? RunRepository.findPendingByPlayerId(
						db,
						currentPlayerId,
						leaderboardFilter,
						leaderboardMonth.range
					)
				: Promise.resolve([]),
			currentPlayerId
				? RunRepository.hasReceivingRunByPlayerId(
						db,
						currentPlayerId,
						leaderboardFilter,
						leaderboardMonth.range,
						activeAfterIso
					)
				: Promise.resolve(false)
		]);

	const annotatedEntries = annotatePlayingEntries(
		page_data.entries.map((entry, index) => ({
			rank: offset + index + 1,
			playerId: entry.playerId,
			name: entry.name,
			course: entry.course,
			score: entry.score,
			verified: entry.verified,
			institutional: entry.institutional,
			runId: entry.runId,
			engineVersion: entry.engineVersion,
			leaderboardVersion: entry.leaderboardVersion,
			leaderboardKind: entry.identityKind,
			validationStatus: entry.validationStatus,
			isPlaying: false
		})),
		currentPlayerId,
		hasReceivingRun
	);

	return {
		mode,
		version: leaderboardVersion,
		month: leaderboardMonth.value,
		availableVersions,
		availableMonths,
		entries: annotatedEntries,
		pendingEntries: pendingRuns.map((run) => ({
			rank: null,
			playerId: run.account_id ?? null,
			name: run.leaderboard_name ?? (run.identity_kind === 'authenticated' ? 'Conta' : 'Anonimo'),
			course: run.leaderboard_course ?? 'nenhum',
			score: run.client_score ?? 0,
			verified: false,
			institutional: false,
			runId: run.id,
			engineVersion: run.engine_version,
			leaderboardVersion: run.leaderboard_version,
			leaderboardKind: run.identity_kind as 'anonymous' | 'authenticated',
			validationStatus: run.status === 'processing' ? 'processing' : 'queued',
			isPlaying: false
		})),
		total: page_data.total,
		page,
		perPage: PER_PAGE
	};
}

/**
 * Returns ranking positions for the run identified by `runId`.
 * @throws 404 if the run does not exist or has not been validated yet.
 */
export async function getMyRankService(db: Db, runId: string): Promise<MyRankResponse> {
	const run = await RunRepository.findById(db, runId);
	if (!run || run.status !== 'validated') throw error(404, 'Run not found');

	return {
		runId,
		playerId: run.account_id ?? null,
		arcadeRank: await RankingRepository.getArcadeRankForRun(db, runId),
		rankedRank: run.account_id
			? await RankingRepository.getRankForPlayer(db, run.account_id)
			: null,
		institutionalRank: run.account_id
			? await RankingRepository.getInstitutionalRankForPlayer(db, run.account_id)
			: null
	};
}
