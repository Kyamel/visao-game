import { json, error } from '@sveltejs/kit';
import { PlayerRepository } from '$lib/server/repositories/player-repository';
import { RankingRepository } from '$lib/server/repositories/ranking-repository';
import { RunRepository } from '$lib/server/repositories/run-repository';
import { FollowRepository } from '$lib/server/repositories/follow-repository';
import type { PlayerProfile } from '$lib/server/dto/ranking.dto';

export async function GET({ params, url, locals }) {
	const { playerId } = params;
	const viewerId = url.searchParams.get('viewerId') ?? '';

	const player = await PlayerRepository.findById(locals.db, playerId);
	if (!player) throw error(404, 'Player not found');

	const [stats, rankGeral, followerCount, isFollowing] = await Promise.all([
		RunRepository.getPlayerStats(locals.db, playerId),
		RankingRepository.getRankGeral(locals.db, player.best_score),
		FollowRepository.getFollowerCount(locals.db, playerId),
		viewerId ? FollowRepository.isFollowing(locals.db, viewerId, playerId) : Promise.resolve(false)
	]);

	const tickRate = 60;
	const profile: PlayerProfile & { isFollowing: boolean } = {
		id: player.id,
		name: player.name,
		course: player.course,
		verified: Boolean(player.email_verified && player.email?.endsWith('@ufop.edu.br')),
		bestScore: player.best_score,
		avgScore: stats.avgScore,
		totalPlaytimeSecs: Math.floor(stats.totalTicks / tickRate),
		playCount: player.play_count,
		rankGeral,
		followerCount,
		isFollowing
	};

	return json(profile);
}
