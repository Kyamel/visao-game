import { error } from '@sveltejs/kit';
import { defineEndpoint } from '$api/endpoint';
import { followMutationSchema, followResultSchema } from '$api/contracts/run';
import { FollowRepository } from '$lib/server/repositories/follow-repository';
import { PlayerRepository } from '$lib/server/repositories/player-repository';

export const follow = defineEndpoint({
	method: 'POST',
	path: '/api/follow',
	tags: ['Follow'],
	summary: 'Follow a player',
	request: { body: followMutationSchema },
	response: { schema: followResultSchema, description: 'Now following.' },
	errors: { 400: 'Cannot follow yourself.', 401: 'Not signed in.', 404: 'Player not found.' },

	async handler({ body, event }) {
		const { db, player } = event.locals;
		if (!player) throw error(401, 'Login necessario.');
		if (player.id === body.followedId) throw error(400, 'Cannot follow yourself');

		const followed = await PlayerRepository.findById(db, body.followedId);
		if (!followed) throw error(404, 'Player not found');

		await FollowRepository.follow(db, player.id, body.followedId);
		return { following: true };
	}
});

export const unfollow = defineEndpoint({
	method: 'DELETE',
	path: '/api/follow',
	tags: ['Follow'],
	summary: 'Unfollow a player',
	request: { body: followMutationSchema },
	response: { schema: followResultSchema, description: 'No longer following.' },
	errors: { 401: 'Not signed in.' },

	async handler({ body, event }) {
		const { db, player } = event.locals;
		if (!player) throw error(401, 'Login necessario.');

		await FollowRepository.unfollow(db, player.id, body.followedId);
		return { following: false };
	}
});
