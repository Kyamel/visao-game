import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { FollowRepository } from '$lib/server/repositories/follow-repository';
import { RankingRepository } from '$lib/server/repositories/ranking-repository';
import { follows } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import type { FollowerEntry } from '$lib/server/dto/ranking.dto';

export async function GET({ url, locals }) {
	const followedId = url.searchParams.get('followedId') ?? '';
	const viewerId = url.searchParams.get('viewerId') ?? '';
	if (!z.uuid().safeParse(followedId).success) throw error(400, 'Invalid followedId');

	const followerIds = await FollowRepository.getFollowerIds(locals.db, followedId);
	if (followerIds.length === 0) return json({ followers: [] });

	const followRows = await locals.db
		.select()
		.from(follows)
		.where(eq(follows.followed_id, followedId));

	const followedAtMap = new Map(followRows.map((r) => [r.follower_id, r.created_at]));

	const viewerFollowingIds =
		z.uuid().safeParse(viewerId).success
			? new Set(await FollowRepository.getFollowedIds(locals.db, viewerId))
			: new Set<string>();

	const players = await RankingRepository.getTopByIds(locals.db, followerIds);

	const result: FollowerEntry[] = players.map((p, i) => ({
		rank: i + 1,
		playerId: p.id,
		name: p.name,
		course: p.course,
		score: p.best_score,
		verified: Boolean(p.email_verified && p.email?.endsWith('@ufop.edu.br')),
		runId: p.bestRunId,
		engineVersion: p.bestRunEngineVersion,
		followedAt: followedAtMap.get(p.id) ?? '',
		isFollowing: viewerFollowingIds.has(p.id)
	}));

	return json({ followers: result });
}
