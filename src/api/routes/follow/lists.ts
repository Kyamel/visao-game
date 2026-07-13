import { error } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { defineEndpoint } from '$api/endpoint';
import { followersResponseSchema, followingResponseSchema } from '$api/contracts/run';
import type { Course } from '$lib/constants';
import { accountFollows } from '$lib/server/db/schema';
import { FollowRepository } from '$lib/server/repositories/follow-repository';
import { RankingRepository } from '$lib/server/repositories/ranking-repository';

/** A `RankingEntry` from a top-by-ids row, minus the follow-specific fields. */
function toEntry(
	player: Awaited<ReturnType<typeof RankingRepository.getTopByIds>>[number],
	rank: number
) {
	return {
		rank,
		playerId: player.playerId,
		name: player.name,
		course: player.course as Course,
		score: player.score,
		verified: player.verified,
		institutional: player.institutional,
		runId: player.runId,
		engineVersion: player.engineVersion,
		leaderboardVersion: player.leaderboardVersion,
		leaderboardKind: player.identityKind,
		validationStatus: player.validationStatus,
		isPlaying: false
	};
}

export const followers = defineEndpoint({
	method: 'GET',
	path: '/api/followed',
	tags: ['Follow'],
	summary: 'Players who follow me',
	response: { schema: followersResponseSchema, description: 'My followers.' },
	errors: { 401: 'Not signed in.' },

	async handler({ event }) {
		const { db, player } = event.locals;
		if (!player) throw error(401, 'Login necessario.');

		const followerIds = await FollowRepository.getFollowerIds(db, player.id);
		if (followerIds.length === 0) return { followers: [] };

		const followRows = await db
			.select()
			.from(accountFollows)
			.where(eq(accountFollows.followed_account_id, player.id));
		const followedAt = new Map(followRows.map((row) => [row.follower_account_id, row.created_at]));

		const players = await RankingRepository.getTopByIds(db, followerIds);
		const followers = await Promise.all(
			players.map(async (row, index) => ({
				...toEntry(row, index + 1),
				followedAt: followedAt.get(row.playerId ?? '') ?? '',
				isFollowing: row.playerId
					? await FollowRepository.isFollowing(db, player.id, row.playerId)
					: false
			}))
		);

		return { followers };
	}
});

export const following = defineEndpoint({
	method: 'GET',
	path: '/api/following',
	tags: ['Follow'],
	summary: 'Players I follow',
	response: { schema: followingResponseSchema, description: 'Who I follow.' },
	errors: { 401: 'Not signed in.' },

	async handler({ event }) {
		const { db, player } = event.locals;
		if (!player) throw error(401, 'Login necessario.');

		const followedIds = await FollowRepository.getFollowedIds(db, player.id);
		if (followedIds.length === 0) return { following: [] };

		const followRows = await db
			.select()
			.from(accountFollows)
			.where(eq(accountFollows.follower_account_id, player.id));
		const followedAt = new Map(followRows.map((row) => [row.followed_account_id, row.created_at]));

		const players = await RankingRepository.getTopByIds(db, followedIds);
		const following = players.map((row, index) => ({
			...toEntry(row, index + 1),
			followedAt: followedAt.get(row.playerId ?? '') ?? ''
		}));

		return { following };
	}
});
