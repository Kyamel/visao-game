import { json, error } from '@sveltejs/kit';
import { z } from 'zod';
import { FollowRepository } from '$lib/server/repositories/follow-repository';
import { PlayerRepository } from '$lib/server/repositories/player-repository';

const schema = z.object({
	followedId: z.uuid()
});

export async function POST({ request, locals }) {
	if (!locals.player) throw error(401, 'Login necessario.');
	const body = schema.safeParse(await request.json());
	if (!body.success) throw error(400, 'Invalid input');
	const { followedId } = body.data;
	if (locals.player.id === followedId) throw error(400, 'Cannot follow yourself');

	const followed = await PlayerRepository.findById(locals.db, followedId);
	if (!followed) throw error(404, 'Player not found');

	await FollowRepository.follow(locals.db, locals.player.id, followedId);
	return json({ following: true });
}

export async function DELETE({ request, locals }) {
	if (!locals.player) throw error(401, 'Login necessario.');
	const body = schema.safeParse(await request.json());
	if (!body.success) throw error(400, 'Invalid input');

	await FollowRepository.unfollow(locals.db, locals.player.id, body.data.followedId);
	return json({ following: false });
}
