import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { FollowRepository } from '$lib/server/repositories/follow-repository';
import { RankingRepository } from '$lib/server/repositories/ranking-repository';
import { follows } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import type { FollowingEntry } from '$lib/server/dto/ranking.dto';

export async function GET({ url, locals }) {
	const followerId = url.searchParams.get('followerId') ?? '';
	if (!z.uuid().safeParse(followerId).success) throw error(400, 'Invalid followerId');

	const followedIds = await FollowRepository.getFollowedIds(locals.db, followerId);

	if (followedIds.length === 0) return json({ following: [] });

	// Busca os registros de follows para pegar o created_at
	const followRows = await locals.db
		.select()
		.from(follows)
		.where(eq(follows.follower_id, followerId));

	const followedAtMap = new Map(followRows.map((r) => [r.followed_id, r.created_at]));

	const players = await RankingRepository.getTopByIds(locals.db, followedIds);

	const result: FollowingEntry[] = players.map((p, i) => ({
		rank: i + 1,
		playerId: p.id,
		name: p.name,
		course: p.course,
		score: p.best_score,
		verified: Boolean(p.email_verified && p.email?.endsWith('@ufop.edu.br')),
		runId: p.bestRunId,
		engineVersion: p.bestRunEngineVersion,
		followedAt: followedAtMap.get(p.id) ?? ''
	}));

	return json({ following: result });
}
