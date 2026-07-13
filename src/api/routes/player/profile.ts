import { error } from '@sveltejs/kit';
import { defineEndpoint } from '$api/endpoint';
import { playerIdParamSchema, playerProfileSchema } from '$api/contracts/run';
import type { Course } from '$lib/constants';
import { isUfopInstitutionalEmail } from '$lib/server/auth/institutional-email';
import { FollowRepository } from '$lib/server/repositories/follow-repository';
import { PlayerRepository } from '$lib/server/repositories/player-repository';
import { RankingRepository } from '$lib/server/repositories/ranking-repository';
import { RunRepository } from '$lib/server/repositories/run-repository';

const TICK_RATE = 60;

export const playerProfile = defineEndpoint({
	method: 'GET',
	path: '/api/player/[playerId]',
	tags: ['Player'],
	summary: 'A public player profile',
	request: { params: playerIdParamSchema },
	response: { schema: playerProfileSchema, description: 'The profile.' },
	errors: { 404: 'Player not found.' },

	async handler({ params, event }) {
		const { db, player: viewer } = event.locals;
		const { playerId } = params;

		const player = await PlayerRepository.findById(db, playerId);
		if (!player) throw error(404, 'Player not found');

		const [
			primaryEmail,
			stats,
			rankRanked,
			rankInstitutional,
			followerCount,
			isFollowing,
			bestScore
		] = await Promise.all([
			PlayerRepository.findPrimaryEmailByAccountId(db, playerId),
			RunRepository.getPlayerStats(db, playerId),
			RankingRepository.getRankForPlayer(db, playerId),
			RankingRepository.getInstitutionalRankForPlayer(db, playerId),
			FollowRepository.getFollowerCount(db, playerId),
			viewer ? FollowRepository.isFollowing(db, viewer.id, playerId) : Promise.resolve(false),
			RankingRepository.getBestScoreForPlayer(db, playerId)
		]);

		const verified = primaryEmail?.is_verified ?? false;
		return {
			id: player.id,
			name: player.username,
			course: player.course as Course,
			// The email is only ever shown back to its owner.
			email: viewer?.id === playerId ? (primaryEmail?.email ?? null) : null,
			emailVerified: verified,
			institutional: verified && isUfopInstitutionalEmail(primaryEmail?.email_normalized),
			bestScore: bestScore ?? 0,
			avgScore: stats.avgScore,
			totalPlaytimeSecs: Math.floor(stats.totalTicks / TICK_RATE),
			playCount: stats.playCount,
			rankRanked,
			rankInstitutional,
			followerCount,
			isFollowing
		};
	}
});
