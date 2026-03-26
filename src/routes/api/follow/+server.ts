import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { FollowRepository } from '$lib/server/repositories/follow-repository';
import { PlayerRepository } from '$lib/server/repositories/player-repository';

const schema = z.object({
	followerId: z.uuid(),
	followedId: z.uuid()
});

export async function POST({ request, locals }) {
	const body = schema.safeParse(await request.json());
	if (!body.success) throw error(400, 'Invalid input');
	const { followerId, followedId } = body.data;
	if (followerId === followedId) throw error(400, 'Cannot follow yourself');

	const [follower, followed] = await Promise.all([
		PlayerRepository.findById(locals.db, followerId),
		PlayerRepository.findById(locals.db, followedId)
	]);
	if (!follower || !followed) throw error(404, 'Player not found');

	await FollowRepository.follow(locals.db, followerId, followedId);
	return json({ following: true });
}

export async function DELETE({ request, locals }) {
	const body = schema.safeParse(await request.json());
	if (!body.success) throw error(400, 'Invalid input');
	const { followerId, followedId } = body.data;

	await FollowRepository.unfollow(locals.db, followerId, followedId);
	return json({ following: false });
}
