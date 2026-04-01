import type { Db } from '$lib/server/db/client';
import { follows } from '$lib/server/db/schema';
import { eq, and } from 'drizzle-orm';

export const FollowRepository = {
	async follow(db: Db, followerId: string, followedId: string): Promise<void> {
		try {
			await db.insert(follows).values({ follower_id: followerId, followed_id: followedId });
		} catch (err) {
			console.warn('FollowRepository.follow falhou (talvez ja esteja seguindo).', {
				followerId,
				followedId,
				err
			});
		}
	},

	async unfollow(db: Db, followerId: string, followedId: string): Promise<void> {
		await db
			.delete(follows)
			.where(and(eq(follows.follower_id, followerId), eq(follows.followed_id, followedId)));
	},

	async isFollowing(db: Db, followerId: string, followedId: string): Promise<boolean> {
		const rows = await db
			.select()
			.from(follows)
			.where(and(eq(follows.follower_id, followerId), eq(follows.followed_id, followedId)))
			.limit(1);
		return rows.length > 0;
	},

	async getFollowedIds(db: Db, followerId: string): Promise<string[]> {
		const rows = await db
			.select()
			.from(follows)
			.where(eq(follows.follower_id, followerId));
		return rows.map((r) => r.followed_id);
	},

	async getFollowerIds(db: Db, followedId: string): Promise<string[]> {
		const rows = await db
			.select()
			.from(follows)
			.where(eq(follows.followed_id, followedId));
		return rows.map((r) => r.follower_id);
	},

	async getFollowerCount(db: Db, followedId: string): Promise<number> {
		return db.$count(follows, eq(follows.followed_id, followedId));
	}
};
