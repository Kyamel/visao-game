import type { DbExecutor } from '$lib/server/db/client';
import { authSessions } from '$lib/server/db/schema';
import type { InferSelectModel } from 'drizzle-orm';
import { and, desc, eq, gt } from 'drizzle-orm';

export type AuthSession = InferSelectModel<typeof authSessions>;

export const AuthSessionRepository = {
	async create(
		db: DbExecutor,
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

	async findActiveByTokenHash(db: DbExecutor, tokenHash: string): Promise<AuthSession | null> {
		const rows = await db.select().from(authSessions).where(andActiveToken(tokenHash)).limit(1);
		return rows[0] ?? null;
	},

	async touch(db: DbExecutor, id: string): Promise<void> {
		await db
			.update(authSessions)
			.set({ last_seen_at: new Date().toISOString() })
			.where(eq(authSessions.id, id));
	},

	async deleteByTokenHash(db: DbExecutor, tokenHash: string): Promise<void> {
		await db.delete(authSessions).where(eq(authSessions.token_hash, tokenHash));
	},

	async deleteByAccountId(db: DbExecutor, accountId: string): Promise<void> {
		await db.delete(authSessions).where(eq(authSessions.account_id, accountId));
	},

	async listActiveByAccountId(db: DbExecutor, accountId: string): Promise<AuthSession[]> {
		return db
			.select()
			.from(authSessions)
			.where(
				and(
					eq(authSessions.account_id, accountId),
					gt(authSessions.expires_at, new Date().toISOString())
				)
			)
			.orderBy(desc(authSessions.last_seen_at));
	},

	async deleteByIdAndAccountId(db: DbExecutor, id: string, accountId: string): Promise<boolean> {
		const rows = await db
			.delete(authSessions)
			.where(and(eq(authSessions.id, id), eq(authSessions.account_id, accountId)))
			.returning({ id: authSessions.id });
		return rows.length > 0;
	}
};

function andActiveToken(tokenHash: string) {
	return and(
		eq(authSessions.token_hash, tokenHash),
		gt(authSessions.expires_at, new Date().toISOString())
	);
}
