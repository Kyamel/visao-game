import type { DbExecutor } from '$lib/server/db/client';
import { passwordResetTokens } from '$lib/server/db/schema';
import type { InferSelectModel } from 'drizzle-orm';
import { and, eq, gt, isNull } from 'drizzle-orm';

export type PasswordResetToken = InferSelectModel<typeof passwordResetTokens>;

export const PasswordResetTokenRepository = {
	async invalidateByEmailId(db: DbExecutor, accountEmailId: string): Promise<void> {
		await db
			.update(passwordResetTokens)
			.set({ used_at: new Date().toISOString() })
			.where(
				and(
					eq(passwordResetTokens.account_email_id, accountEmailId),
					isNull(passwordResetTokens.used_at)
				)
			);
	},

	async create(
		db: DbExecutor,
		data: { accountEmailId: string; tokenHash: string; expiresAt: string }
	): Promise<PasswordResetToken> {
		const rows = await db
			.insert(passwordResetTokens)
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
	): Promise<PasswordResetToken | null> {
		const rows = await db
			.select()
			.from(passwordResetTokens)
			.where(
				and(
					eq(passwordResetTokens.token_hash, tokenHash),
					gt(passwordResetTokens.expires_at, new Date().toISOString()),
					isNull(passwordResetTokens.used_at)
				)
			)
			.limit(1);
		return rows[0] ?? null;
	},

	async consume(db: DbExecutor, id: string): Promise<void> {
		await db
			.update(passwordResetTokens)
			.set({ used_at: new Date().toISOString() })
			.where(eq(passwordResetTokens.id, id));
	}
};
