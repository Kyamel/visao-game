import type { Db } from '$lib/server/db/client';
import { authSessions } from '$lib/server/db/schema';
import type { InferSelectModel } from 'drizzle-orm';
import { and, eq, gt } from 'drizzle-orm';

export type AuthSession = InferSelectModel<typeof authSessions>;

export const AuthSessionRepository = {
	async create(
		db: Db,
		data: {
			accountId: string;
			tokenHash: string;
			expiresAt: string;
			ipHash?: string;
			userAgent?: string;
		}
	): Promise<AuthSession> {
		const rows = await db
			.insert(authSessions)
			.values({
				account_id: data.accountId,
				token_hash: data.tokenHash,
				expires_at: data.expiresAt,
				ip_hash: data.ipHash,
				user_agent: data.userAgent
			})
			.returning();
		return rows[0];
	},

	async findActiveByTokenHash(db: Db, tokenHash: string): Promise<AuthSession | null> {
		const rows = await db
			.select()
			.from(authSessions)
			.where(andActiveToken(tokenHash))
			.limit(1);
		return rows[0] ?? null;
	},

	async touch(db: Db, id: string): Promise<void> {
		await db
			.update(authSessions)
			.set({ last_seen_at: new Date().toISOString() })
			.where(eq(authSessions.id, id));
	},

	async deleteByTokenHash(db: Db, tokenHash: string): Promise<void> {
		await db.delete(authSessions).where(eq(authSessions.token_hash, tokenHash));
	},

	async deleteByAccountId(db: Db, accountId: string): Promise<void> {
		await db.delete(authSessions).where(eq(authSessions.account_id, accountId));
	}
};

function andActiveToken(tokenHash: string) {
	return and(eq(authSessions.token_hash, tokenHash), gt(authSessions.expires_at, new Date().toISOString()));
}
