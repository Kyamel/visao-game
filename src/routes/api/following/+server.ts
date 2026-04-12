import { json, error } from '@sveltejs/kit';
import { FollowRepository } from '$lib/server/repositories/follow-repository';
import { RankingRepository } from '$lib/server/repositories/ranking-repository';
import { accountFollows } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import type { FollowingEntry } from '$lib/server/dto/ranking.dto';

export async function GET({ locals }) {
	if (!locals.player) throw error(401, 'Login necessario.');

	const followedIds = await FollowRepository.getFollowedIds(locals.db, locals.player.id);
	if (followedIds.length === 0) return json({ following: [] });

	const followRows = await locals.db
		.select()
		.from(accountFollows)
		.where(eq(accountFollows.follower_account_id, locals.player.id));
	const followedAtMap = new Map(followRows.map((row) => [row.followed_account_id, row.created_at]));

	const players = await RankingRepository.getTopByIds(locals.db, followedIds);
	const result: FollowingEntry[] = players.map((player, index) => ({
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
		followedAt: followedAtMap.get(player.playerId ?? '') ?? ''
	}));

	return json({ following: result });
}
