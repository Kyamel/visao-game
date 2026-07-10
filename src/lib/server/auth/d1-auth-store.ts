/**
 * `AuthStore` over this project's D1 schema.
 *
 * Two impedance mismatches the module cannot see:
 *
 * - Verification and reset tokens hang off `account_emails`, not `accounts`, so
 *   `userId` in the module means "owner of the primary email" here.
 * - `institutional` is derived, not stored: a verified UFOP address. It rides
 *   along in `AuthProfile` because only this project cares.
 */

import { and, count, desc, eq, gt, isNull } from 'drizzle-orm';
import type {
	AuthStore,
	AuthUser,
	CreateSessionInput,
	CreateSingleUseTokenInput,
	CreateUserInput,
	CredentialsRecord,
	DeviceRecord,
	SessionRecord,
	SingleUseTokenRecord
} from '$api/auth/store';
import { runD1Transaction, type Db } from '$lib/server/db/client';
import {
	accountCredentials,
	accountEmails,
	accounts,
	authSessions,
	emailVerificationTokens,
	failedLoginAttempts,
	knownLoginDevices,
	passwordResetTokens
} from '$lib/server/db/schema';
import { normalizeEmail, normalizeUsername } from '$lib/server/repositories/player-repository';
import { isUfopInstitutionalEmail } from './institutional-email';

export type VisaoProfile = {
	course: string;
	institutional: boolean;
};

export type VisaoAuthUser = AuthUser<VisaoProfile>;

const nowIso = () => new Date().toISOString();
const toDate = (value: string | null): Date | null => (value ? new Date(value) : null);

type AccountRow = typeof accounts.$inferSelect;
type EmailRow = typeof accountEmails.$inferSelect;

function toAuthUser(account: AccountRow, email: EmailRow | null): VisaoAuthUser {
	const verified = email?.is_verified ?? false;
	return {
		id: account.id,
		username: account.username,
		email: email?.email ?? null,
		emailVerified: verified,
		profile: {
			course: account.course,
			institutional: verified && isUfopInstitutionalEmail(email?.email_normalized)
		}
	};
}

function toSession(row: typeof authSessions.$inferSelect): SessionRecord {
	return {
		id: row.id,
		userId: row.account_id,
		expiresAt: new Date(row.expires_at),
		revokedAt: toDate(row.revoked_at),
		replacedById: row.replaced_by_id,
		createdAt: new Date(row.created_at),
		lastSeenAt: new Date(row.last_seen_at),
		userAgent: row.user_agent
	};
}

export function createD1AuthStore(db: Db): AuthStore<VisaoProfile> {
	async function primaryEmail(accountId: string): Promise<EmailRow | null> {
		const [row] = await db
			.select()
			.from(accountEmails)
			.where(and(eq(accountEmails.account_id, accountId), eq(accountEmails.is_primary, true)))
			.limit(1);
		return row ?? null;
	}

	async function accountIdForEmailId(emailId: string): Promise<string | null> {
		const [row] = await db
			.select({ account_id: accountEmails.account_id })
			.from(accountEmails)
			.where(eq(accountEmails.id, emailId))
			.limit(1);
		return row?.account_id ?? null;
	}

	async function toSingleUseToken(row: {
		id: string;
		account_email_id: string;
		expires_at: string;
		used_at: string | null;
		created_at: string;
	}): Promise<SingleUseTokenRecord | null> {
		const userId = await accountIdForEmailId(row.account_email_id);
		if (!userId) return null;
		return {
			id: row.id,
			userId,
			expiresAt: new Date(row.expires_at),
			usedAt: toDate(row.used_at),
			createdAt: new Date(row.created_at)
		};
	}

	return {
		async findByLogin(login): Promise<CredentialsRecord<VisaoProfile> | null> {
			const normalized = normalizeEmail(login);

			const [byUsername] = await db
				.select()
				.from(accounts)
				.where(eq(accounts.username_lower, normalizeUsername(login)))
				.limit(1);

			let account = byUsername ?? null;
			if (!account) {
				const [email] = await db
					.select()
					.from(accountEmails)
					.where(eq(accountEmails.email_normalized, normalized))
					.limit(1);
				if (!email) return null;
				const [row] = await db
					.select()
					.from(accounts)
					.where(eq(accounts.id, email.account_id))
					.limit(1);
				account = row ?? null;
			}
			if (!account) return null;

			const [credential] = await db
				.select()
				.from(accountCredentials)
				.where(eq(accountCredentials.account_id, account.id))
				.limit(1);
			if (!credential) return null;

			return {
				user: toAuthUser(account, await primaryEmail(account.id)),
				passwordHash: credential.password_hash
			};
		},

		async findById(id) {
			const [account] = await db.select().from(accounts).where(eq(accounts.id, id)).limit(1);
			if (!account) return null;
			return toAuthUser(account, await primaryEmail(id));
		},

		async usernameExists(username) {
			const [row] = await db
				.select({ id: accounts.id })
				.from(accounts)
				.where(eq(accounts.username_lower, normalizeUsername(username)))
				.limit(1);
			return Boolean(row);
		},

		async emailExists(email) {
			const [row] = await db
				.select({ id: accountEmails.id })
				.from(accountEmails)
				.where(eq(accountEmails.email_normalized, normalizeEmail(email)))
				.limit(1);
			return Boolean(row);
		},

		async createUser(input: CreateUserInput<VisaoProfile>) {
			const accountId = crypto.randomUUID();
			const emailId = crypto.randomUUID();
			const now = nowIso();

			await runD1Transaction(db, [
				db.insert(accounts).values({
					id: accountId,
					username: input.username.trim(),
					username_lower: normalizeUsername(input.username),
					course: input.profile.course,
					created_at: now,
					updated_at: now
				}),
				db.insert(accountCredentials).values({
					account_id: accountId,
					password_hash: input.passwordHash,
					created_at: now,
					updated_at: now
				}),
				db.insert(accountEmails).values({
					id: emailId,
					account_id: accountId,
					email: input.email.trim(),
					email_normalized: normalizeEmail(input.email),
					is_primary: true,
					is_verified: false,
					created_at: now,
					updated_at: now
				})
			]);

			return { id: accountId };
		},

		async updatePassword(userId, passwordHash) {
			await db
				.update(accountCredentials)
				.set({ password_hash: passwordHash, updated_at: nowIso() })
				.where(eq(accountCredentials.account_id, userId));
		},

		async createSession(input: CreateSessionInput) {
			const now = nowIso();
			await db.insert(authSessions).values({
				id: input.id,
				account_id: input.userId,
				token_hash: input.tokenHash,
				expires_at: input.expiresAt.toISOString(),
				ip_hash: input.ipHash ?? null,
				user_agent: input.userAgent ?? null,
				created_at: now,
				last_seen_at: now
			});
		},

		async findSessionByTokenHash(tokenHash) {
			const [row] = await db
				.select()
				.from(authSessions)
				.where(eq(authSessions.token_hash, tokenHash))
				.limit(1);
			return row ? toSession(row) : null;
		},

		async findSessionById(id) {
			const [row] = await db.select().from(authSessions).where(eq(authSessions.id, id)).limit(1);
			return row ? toSession(row) : null;
		},

		async listSessions(userId) {
			const rows = await db
				.select()
				.from(authSessions)
				.where(
					and(
						eq(authSessions.account_id, userId),
						isNull(authSessions.revoked_at),
						gt(authSessions.expires_at, nowIso())
					)
				)
				.orderBy(desc(authSessions.last_seen_at));
			return rows.map(toSession);
		},

		async revokeSession(id, replacedById) {
			const rows = await db
				.update(authSessions)
				.set({ revoked_at: nowIso(), replaced_by_id: replacedById })
				.where(and(eq(authSessions.id, id), isNull(authSessions.revoked_at)))
				.returning({ id: authSessions.id });
			return rows.length > 0;
		},

		async revokeSessionForUser(id, userId) {
			const rows = await db
				.update(authSessions)
				.set({ revoked_at: nowIso() })
				.where(
					and(
						eq(authSessions.id, id),
						eq(authSessions.account_id, userId),
						isNull(authSessions.revoked_at)
					)
				)
				.returning({ id: authSessions.id });
			return rows.length > 0;
		},

		async revokeAllSessions(userId) {
			await db
				.update(authSessions)
				.set({ revoked_at: nowIso() })
				.where(and(eq(authSessions.account_id, userId), isNull(authSessions.revoked_at)));
		},

		async touchSession(id) {
			await db.update(authSessions).set({ last_seen_at: nowIso() }).where(eq(authSessions.id, id));
		},

		async createEmailVerificationToken(input: CreateSingleUseTokenInput) {
			const email = await primaryEmail(input.userId);
			if (!email) return;
			await db.insert(emailVerificationTokens).values({
				account_email_id: email.id,
				token_hash: input.tokenHash,
				expires_at: input.expiresAt.toISOString()
			});
		},

		async findEmailVerificationToken(tokenHash) {
			const [row] = await db
				.select()
				.from(emailVerificationTokens)
				.where(eq(emailVerificationTokens.token_hash, tokenHash))
				.limit(1);
			return row ? toSingleUseToken(row) : null;
		},

		async consumeEmailVerificationToken(id, userId) {
			const email = await primaryEmail(userId);
			if (!email) return;
			const now = nowIso();
			await runD1Transaction(db, [
				db
					.update(emailVerificationTokens)
					.set({ used_at: now })
					.where(eq(emailVerificationTokens.id, id)),
				db
					.update(accountEmails)
					.set({ is_verified: true, verified_at: now, updated_at: now })
					.where(eq(accountEmails.id, email.id))
			]);
		},

		async latestEmailVerificationTokenAt(userId) {
			const email = await primaryEmail(userId);
			if (!email) return null;
			const [row] = await db
				.select({ created_at: emailVerificationTokens.created_at })
				.from(emailVerificationTokens)
				.where(eq(emailVerificationTokens.account_email_id, email.id))
				.orderBy(desc(emailVerificationTokens.created_at))
				.limit(1);
			return row ? new Date(row.created_at) : null;
		},

		async createPasswordResetToken(input: CreateSingleUseTokenInput) {
			const email = await primaryEmail(input.userId);
			if (!email) return;
			const now = nowIso();
			await runD1Transaction(db, [
				// Only the newest link may work.
				db
					.update(passwordResetTokens)
					.set({ used_at: now })
					.where(
						and(
							eq(passwordResetTokens.account_email_id, email.id),
							isNull(passwordResetTokens.used_at)
						)
					),
				db.insert(passwordResetTokens).values({
					account_email_id: email.id,
					token_hash: input.tokenHash,
					expires_at: input.expiresAt.toISOString()
				})
			]);
		},

		async findPasswordResetToken(tokenHash) {
			const [row] = await db
				.select()
				.from(passwordResetTokens)
				.where(eq(passwordResetTokens.token_hash, tokenHash))
				.limit(1);
			return row ? toSingleUseToken(row) : null;
		},

		async latestPasswordResetTokenAt(userId) {
			const email = await primaryEmail(userId);
			if (!email) return null;
			const [row] = await db
				.select({ created_at: passwordResetTokens.created_at })
				.from(passwordResetTokens)
				.where(eq(passwordResetTokens.account_email_id, email.id))
				.orderBy(desc(passwordResetTokens.created_at))
				.limit(1);
			return row ? new Date(row.created_at) : null;
		},

		async completePasswordReset({ tokenId, userId, passwordHash }) {
			const now = nowIso();
			await runD1Transaction(db, [
				db
					.update(accountCredentials)
					.set({ password_hash: passwordHash, updated_at: now })
					.where(eq(accountCredentials.account_id, userId)),
				db
					.update(passwordResetTokens)
					.set({ used_at: now })
					.where(eq(passwordResetTokens.id, tokenId)),
				// Changing the password signs every device out.
				db
					.update(authSessions)
					.set({ revoked_at: now })
					.where(and(eq(authSessions.account_id, userId), isNull(authSessions.revoked_at)))
			]);
		},

		async listDevices(userId): Promise<DeviceRecord[]> {
			const rows = await db
				.select()
				.from(knownLoginDevices)
				.where(eq(knownLoginDevices.account_id, userId))
				.orderBy(desc(knownLoginDevices.last_seen_at));

			return rows.map((row) => ({
				id: row.id,
				deviceLabel: row.device_label,
				userAgent: row.user_agent,
				firstSeenAt: new Date(row.first_seen_at),
				lastSeenAt: new Date(row.last_seen_at)
			}));
		},

		async findDevice(userId, deviceHash) {
			const [row] = await db
				.select()
				.from(knownLoginDevices)
				.where(
					and(
						eq(knownLoginDevices.account_id, userId),
						eq(knownLoginDevices.device_hash, deviceHash)
					)
				)
				.limit(1);

			if (!row) return null;
			return {
				id: row.id,
				deviceLabel: row.device_label,
				userAgent: row.user_agent,
				firstSeenAt: new Date(row.first_seen_at),
				lastSeenAt: new Date(row.last_seen_at)
			};
		},

		async countDevices(userId) {
			const [row] = await db
				.select({ value: count() })
				.from(knownLoginDevices)
				.where(eq(knownLoginDevices.account_id, userId));
			return row?.value ?? 0;
		},

		async upsertDevice(input) {
			const now = nowIso();
			await db
				.insert(knownLoginDevices)
				.values({
					account_id: input.userId,
					device_hash: input.deviceHash,
					device_label: input.deviceLabel,
					user_agent: input.userAgent ?? null,
					last_ip_hash: input.ipHash ?? null,
					first_seen_at: now,
					last_seen_at: now
				})
				.onConflictDoUpdate({
					target: [knownLoginDevices.account_id, knownLoginDevices.device_hash],
					set: {
						device_label: input.deviceLabel,
						user_agent: input.userAgent ?? null,
						last_ip_hash: input.ipHash ?? null,
						last_seen_at: now
					}
				});
		},

		async revokeDevice(userId, deviceId) {
			const rows = await db
				.delete(knownLoginDevices)
				.where(and(eq(knownLoginDevices.id, deviceId), eq(knownLoginDevices.account_id, userId)))
				.returning({ id: knownLoginDevices.id });
			return rows.length > 0;
		},

		async countRecentFailedLogins(login, since) {
			const [row] = await db
				.select({ value: count() })
				.from(failedLoginAttempts)
				.where(
					and(
						eq(failedLoginAttempts.login_lower, login.toLowerCase()),
						gt(failedLoginAttempts.attempted_at, since.toISOString())
					)
				);
			return row?.value ?? 0;
		},

		async recordFailedLogin(login) {
			await db.insert(failedLoginAttempts).values({ login_lower: login.toLowerCase() });
		},

		async clearFailedLogins(login) {
			await db
				.delete(failedLoginAttempts)
				.where(eq(failedLoginAttempts.login_lower, login.toLowerCase()));
		}
	};
}
