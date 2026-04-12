import { json, error } from '@sveltejs/kit';
import { FollowRepository } from '$lib/server/repositories/follow-repository';
import { RankingRepository } from '$lib/server/repositories/ranking-repository';
import { accountFollows } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import type { FollowerEntry } from '$lib/server/dto/ranking.dto';

export async function GET({ locals }) {
	if (!locals.player) throw error(401, 'Login necessario.');

	const followerIds = await FollowRepository.getFollowerIds(locals.db, locals.player.id);
	if (followerIds.length === 0) return json({ followers: [] });

	const followRows = await locals.db
		.select()
		.from(accountFollows)
		.where(eq(accountFollows.followed_account_id, locals.player.id));
	const followedAtMap = new Map(followRows.map((row) => [row.follower_account_id, row.created_at]));

	const players = await RankingRepository.getTopByIds(locals.db, followerIds);
	const result: FollowerEntry[] = await Promise.all(
		players.map(async (player, index) => ({
			rank: index + 1,
			playerId: player.playerId,
			name: player.name,
			course: player.course,
			score: player.score,
			verified: player.verified,
			institutional: player.institutional,
			runId: player.runId,
			engineVersion: player.engineVersion,
			leaderboardVersion: player.leaderboardVersion,
			leaderboardKind: player.identityKind,
			validationStatus: player.validationStatus,
			isPlaying: false,
			followedAt: followedAtMap.get(player.playerId ?? '') ?? '',
			isFollowing: player.playerId
				? await FollowRepository.isFollowing(locals.db, locals.player!.id, player.playerId)
				: false
		}))
	);

	return json({ followers: result });
}
