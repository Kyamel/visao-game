import { json, error } from '@sveltejs/kit';
import { PlayerRepository } from '$lib/server/repositories/player-repository';
import { RankingRepository } from '$lib/server/repositories/ranking-repository';
import { RunRepository } from '$lib/server/repositories/run-repository';
import { FollowRepository } from '$lib/server/repositories/follow-repository';
import { isUfopInstitutionalEmail } from '$lib/server/auth/institutional-email';
import type { PlayerProfile } from '$lib/server/dto/ranking.dto';

export async function GET({ params, locals }) {
	const { playerId } = params;

	const player = await PlayerRepository.findById(locals.db, playerId);
	if (!player) throw error(404, 'Player not found');

	const [primaryEmail, stats, rankRanked, rankInstitutional, followerCount, isFollowing, rankedEntries] =
		await Promise.all([
			PlayerRepository.findPrimaryEmailByAccountId(locals.db, playerId),
			RunRepository.getPlayerStats(locals.db, playerId),
			RankingRepository.getRankForPlayer(locals.db, playerId),
			RankingRepository.getInstitutionalRankForPlayer(locals.db, playerId),
			FollowRepository.getFollowerCount(locals.db, playerId),
			locals.player ? FollowRepository.isFollowing(locals.db, locals.player.id, playerId) : Promise.resolve(false),
			RankingRepository.getRankedEntries(locals.db)
		]);

	const rankedEntry = rankedEntries.find((entry) => entry.playerId === playerId);

	const tickRate = 60;
	const profile: PlayerProfile & { isFollowing: boolean } = {
		id: player.id,
		name: player.username,
		course: player.course,
		email: locals.player?.id === playerId ? (primaryEmail?.email ?? null) : null,
		emailVerified: primaryEmail?.is_verified ?? false,
		institutional:
			(primaryEmail?.is_verified ?? false) &&
			isUfopInstitutionalEmail(primaryEmail?.email_normalized),
		bestScore: rankedEntry?.score ?? 0,
		avgScore: stats.avgScore,
		totalPlaytimeSecs: Math.floor(stats.totalTicks / tickRate),
		playCount: stats.playCount,
		rankRanked,
		rankInstitutional,
		followerCount,
		isFollowing
	};

	return json(profile);
}
