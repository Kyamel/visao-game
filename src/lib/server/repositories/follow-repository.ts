import type { Db } from '$lib/server/db/client';
import { accountFollows } from '$lib/server/db/schema';
import { and, eq } from 'drizzle-orm';

export const FollowRepository = {
	async follow(db: Db, followerId: string, followedId: string): Promise<void> {
		try {
			await db.insert(accountFollows).values({
				follower_account_id: followerId,
				followed_account_id: followedId
			});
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
			.delete(accountFollows)
			.where(
				and(
					eq(accountFollows.follower_account_id, followerId),
					eq(accountFollows.followed_account_id, followedId)
				)
			);
	},

	async isFollowing(db: Db, followerId: string, followedId: string): Promise<boolean> {
		const rows = await db
			.select()
			.from(accountFollows)
			.where(
				and(
					eq(accountFollows.follower_account_id, followerId),
					eq(accountFollows.followed_account_id, followedId)
				)
			)
			.limit(1);
		return rows.length > 0;
	},

	async getFollowedIds(db: Db, followerId: string): Promise<string[]> {
		const rows = await db
			.select()
			.from(accountFollows)
			.where(eq(accountFollows.follower_account_id, followerId));
		return rows.map((r) => r.followed_account_id);
	},

	async getFollowerIds(db: Db, followedId: string): Promise<string[]> {
		const rows = await db
			.select()
			.from(accountFollows)
			.where(eq(accountFollows.followed_account_id, followedId));
		return rows.map((r) => r.follower_account_id);
	},

	async getFollowerCount(db: Db, followedId: string): Promise<number> {
		return db.$count(accountFollows, eq(accountFollows.followed_account_id, followedId));
	}
};
