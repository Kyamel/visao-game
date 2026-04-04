import { error } from '@sveltejs/kit';
import type { Db } from '$lib/server/db/client';
import { getActiveEngineDefinition } from '$lib/engine/loader';
import { PlayerRepository } from '../repositories/player-repository';
import { RankingRepository } from '../repositories/ranking-repository';
import { RunRepository } from '../repositories/run-repository';
import type {
	LeaderboardMode,
	LeaderboardResponse,
	MyRankResponse
} from '../dto/ranking.dto';

const PER_PAGE = 50;

/** Returns `version` if provided and non-empty, otherwise falls back to the current engine's leaderboard version. */
async function resolveLeaderboardVersion(db: Db, version?: string | null): Promise<string> {
	void db;
	return version?.trim() || getActiveEngineDefinition().leaderboardVersion;
}

/**
 * Fetches a paginated leaderboard for the given mode and version.
 * @param mode    - `'arcade'`, `'ranked'`, or `'institutional'`.
 * @param page    - one-based page number.
 * @param version - leaderboard version string; defaults to the current engine version.
 */
export async function getLeaderboardService(
	db: Db,
	mode: LeaderboardMode,
	page = 1,
	version?: string | null
): Promise<LeaderboardResponse> {
	const leaderboardVersion = await resolveLeaderboardVersion(db, version);
	const offset = (page - 1) * PER_PAGE;
	const availableVersions = await RunRepository.listLeaderboardVersions(db);

	let entries;
	switch (mode) {
		case 'arcade':
			entries = await RankingRepository.getArcadeEntries(db, leaderboardVersion);
			break;
		case 'ranked':
			entries = await RankingRepository.getRankedEntries(db, leaderboardVersion);
			break;
		case 'institutional':
			entries = await RankingRepository.getInstitutionalEntries(db, leaderboardVersion);
			break;
		default:
			throw error(400, 'Invalid leaderboard mode.');
	}

	return {
		mode,
		version: leaderboardVersion,
		availableVersions,
		entries: entries.slice(offset, offset + PER_PAGE).map((entry, index) => ({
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
			leaderboardKind: entry.identityKind
		})),
		total: entries.length,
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
		arcadeRank: await RankingRepository.getArcadeRankForRun(db, runId, run.leaderboard_version),
		rankedRank: run.account_id
			? await RankingRepository.getRankForPlayer(db, run.account_id, run.leaderboard_version)
			: null,
		institutionalRank: run.account_id
			? await RankingRepository.getInstitutionalRankForPlayer(
					db,
					run.account_id,
					run.leaderboard_version
				)
			: null
	};
}
