import type { DbExecutor } from '$lib/server/db/client';
import { emailVerificationTokens } from '$lib/server/db/schema';
import type { InferSelectModel } from 'drizzle-orm';
import { and, eq, gt, isNull } from 'drizzle-orm';

export type EmailVerificationToken = InferSelectModel<typeof emailVerificationTokens>;

export const EmailVerificationRepository = {
	async invalidateByEmailId(db: DbExecutor, accountEmailId: string): Promise<void> {
		await db
			.update(emailVerificationTokens)
			.set({ used_at: new Date().toISOString() })
			.where(
				and(
					eq(emailVerificationTokens.account_email_id, accountEmailId),
					isNull(emailVerificationTokens.used_at)
				)
			);
	},

	async create(
		db: DbExecutor,
		data: { accountEmailId: string; tokenHash: string; expiresAt: string }
	): Promise<EmailVerificationToken> {
		const rows = await db
			.insert(emailVerificationTokens)
			.values({
				account_email_id: data.accountEmailId,
				token_hash: data.tokenHash,
				expires_at: data.expiresAt
			})
			.returning();
		return rows[0];
	},

	async findUsableByTokenHash(
		db: DbExecutor,
		tokenHash: string
	): Promise<EmailVerificationToken | null> {
		const rows = await db
			.select()
			.from(emailVerificationTokens)
			.where(
				and(
					eq(emailVerificationTokens.token_hash, tokenHash),
					gt(emailVerificationTokens.expires_at, new Date().toISOString()),
					isNull(emailVerificationTokens.used_at)
				)
			)
			.limit(1);
		return rows[0] ?? null;
	},

	async consume(db: DbExecutor, id: string): Promise<void> {
		await db
			.update(emailVerificationTokens)
			.set({ used_at: new Date().toISOString() })
			.where(eq(emailVerificationTokens.id, id));
	}
};
