import type { DbExecutor } from '$lib/server/db/client';
import { accounts, accountCredentials, accountEmails } from '$lib/server/db/schema';
import type { InferSelectModel } from 'drizzle-orm';
import { and, eq, inArray } from 'drizzle-orm';

export type Player = InferSelectModel<typeof accounts>;
export type PlayerEmail = InferSelectModel<typeof accountEmails>;
export type PlayerCredential = InferSelectModel<typeof accountCredentials>;

export function normalizeUsername(username: string): string {
	return username.trim().toLowerCase();
}

export function normalizeEmail(email: string): string {
	return email.trim().toLowerCase();
}

export const PlayerRepository = {
	async findById(db: DbExecutor, id: string): Promise<Player | null> {
		const rows = await db.select().from(accounts).where(eq(accounts.id, id)).limit(1);
		return rows[0] ?? null;
	},

	async findByIds(db: DbExecutor, ids: string[]): Promise<Player[]> {
		if (ids.length === 0) return [];
		return db.select().from(accounts).where(inArray(accounts.id, ids));
	},

	async findByUsernameLower(db: DbExecutor, usernameLower: string): Promise<Player | null> {
		const rows = await db
			.select()
			.from(accounts)
			.where(eq(accounts.username_lower, usernameLower))
			.limit(1);
		return rows[0] ?? null;
	},

	async create(db: DbExecutor, data: { username: string; course: string }): Promise<Player> {
		const rows = await db
			.insert(accounts)
			.values({
				username: data.username.trim(),
				username_lower: normalizeUsername(data.username),
				course: data.course
			})
			.returning();
		return rows[0];
	},

	async updateProfile(
		db: DbExecutor,
		id: string,
		data: { username: string; course: string }
	): Promise<Player | null> {
		const rows = await db
			.update(accounts)
			.set({
				username: data.username.trim(),
				username_lower: normalizeUsername(data.username),
				course: data.course,
				updated_at: new Date().toISOString()
			})
			.where(eq(accounts.id, id))
			.returning();
		return rows[0] ?? null;
	},

	async createCredential(
		db: DbExecutor,
		accountId: string,
		passwordHash: string
	): Promise<PlayerCredential> {
		const rows = await db
			.insert(accountCredentials)
			.values({
				account_id: accountId,
				password_hash: passwordHash
			})
			.returning();
		return rows[0];
	},

	async findCredentialByAccountId(
		db: DbExecutor,
		accountId: string
	): Promise<PlayerCredential | null> {
		const rows = await db
			.select()
			.from(accountCredentials)
			.where(eq(accountCredentials.account_id, accountId))
			.limit(1);
		return rows[0] ?? null;
	},

	async updateCredentialPassword(
		db: DbExecutor,
		accountId: string,
		passwordHash: string
	): Promise<PlayerCredential | null> {
		const rows = await db
			.update(accountCredentials)
			.set({
				password_hash: passwordHash,
				updated_at: new Date().toISOString()
			})
			.where(eq(accountCredentials.account_id, accountId))
			.returning();
		return rows[0] ?? null;
	},

	async createPrimaryEmail(db: DbExecutor, accountId: string, email: string): Promise<PlayerEmail> {
		const now = new Date().toISOString();
		const rows = await db
			.insert(accountEmails)
			.values({
				account_id: accountId,
				email: email.trim(),
				email_normalized: normalizeEmail(email),
				is_primary: true,
				created_at: now,
				updated_at: now
			})
			.returning();
		return rows[0];
	},

	async findPrimaryEmailByAccountId(
		db: DbExecutor,
		accountId: string
	): Promise<PlayerEmail | null> {
		const rows = await db
			.select()
			.from(accountEmails)
			.where(and(eq(accountEmails.account_id, accountId), eq(accountEmails.is_primary, true)))
			.limit(1);
		return rows[0] ?? null;
	},

	async findEmailByNormalized(
		db: DbExecutor,
		normalizedEmail: string
	): Promise<PlayerEmail | null> {
		const rows = await db
			.select()
			.from(accountEmails)
			.where(eq(accountEmails.email_normalized, normalizedEmail))
			.limit(1);
		return rows[0] ?? null;
	},

	async findEmailById(db: DbExecutor, emailId: string): Promise<PlayerEmail | null> {
		const rows = await db
			.select()
			.from(accountEmails)
			.where(eq(accountEmails.id, emailId))
			.limit(1);
		return rows[0] ?? null;
	},

	async markEmailVerified(db: DbExecutor, emailId: string): Promise<PlayerEmail | null> {
		const now = new Date().toISOString();
		const rows = await db
			.update(accountEmails)
			.set({
				is_verified: true,
				verified_at: now,
				updated_at: now
			})
			.where(eq(accountEmails.id, emailId))
			.returning();
		return rows[0] ?? null;
	},

	async findByLogin(
		db: DbExecutor,
		login: string
	): Promise<{ player: Player; email: PlayerEmail | null } | null> {
		const normalized = normalizeEmail(login);

		const byUsername = await this.findByUsernameLower(db, normalized);
		if (byUsername) {
			return {
				player: byUsername,
				email: await this.findPrimaryEmailByAccountId(db, byUsername.id)
			};
		}

		const email = await this.findEmailByNormalized(db, normalized);
		if (!email) return null;

		const player = await this.findById(db, email.account_id);
		if (!player) return null;

		return { player, email };
	}
};
