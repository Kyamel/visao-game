/**
 * auth module — in-memory `AuthStore`.
 *
 * Reference implementation and test double. It is the shortest complete answer
 * to "what does my project have to provide?", and the service specs run against
 * it so the logic is tested without a database.
 */

import type {
	AuthProfile,
	AuthStore,
	AuthUser,
	CreateSessionInput,
	CreateSingleUseTokenInput,
	CreateUserInput,
	CredentialsRecord,
	DeviceRecord,
	SessionRecord,
	SingleUseTokenRecord
} from './store';

type UserRow<TProfile extends AuthProfile> = AuthUser<TProfile> & { passwordHash: string };

export function createMemoryAuthStore<TProfile extends AuthProfile>(): AuthStore<TProfile> & {
	seedVerified(userId: string): void;
} {
	const users = new Map<string, UserRow<TProfile>>();
	const sessions = new Map<string, SessionRecord & { tokenHash: string }>();
	const emailTokens = new Map<string, SingleUseTokenRecord & { tokenHash: string }>();
	const resetTokens = new Map<string, SingleUseTokenRecord & { tokenHash: string }>();
	const devices = new Map<string, DeviceRecord & { userId: string; deviceHash: string }>();
	const failedLogins: Array<{ login: string; at: Date }> = [];

	const asUser = (row: UserRow<TProfile>): AuthUser<TProfile> => ({
		id: row.id,
		username: row.username,
		email: row.email,
		emailVerified: row.emailVerified,
		profile: row.profile
	});

	const findUserByLogin = (login: string) => {
		const needle = login.toLowerCase();
		return [...users.values()].find(
			(row) => row.username.toLowerCase() === needle || row.email?.toLowerCase() === needle
		);
	};

	return {
		seedVerified(userId) {
			const row = users.get(userId);
			if (row) row.emailVerified = true;
		},

		async findByLogin(login): Promise<CredentialsRecord<TProfile> | null> {
			const row = findUserByLogin(login);
			return row ? { user: asUser(row), passwordHash: row.passwordHash } : null;
		},

		async findById(id) {
			const row = users.get(id);
			return row ? asUser(row) : null;
		},

		async usernameExists(username) {
			const needle = username.toLowerCase();
			return [...users.values()].some((row) => row.username.toLowerCase() === needle);
		},

		async emailExists(email) {
			const needle = email.toLowerCase();
			return [...users.values()].some((row) => row.email?.toLowerCase() === needle);
		},

		async createUser(input: CreateUserInput<TProfile>) {
			const id = crypto.randomUUID();
			users.set(id, {
				id,
				username: input.username,
				email: input.email,
				emailVerified: false,
				profile: input.profile,
				passwordHash: input.passwordHash
			});
			return { id };
		},

		async updatePassword(userId, passwordHash) {
			const row = users.get(userId);
			if (row) row.passwordHash = passwordHash;
		},

		async createSession(input: CreateSessionInput) {
			const now = new Date();
			sessions.set(input.id, {
				id: input.id,
				userId: input.userId,
				tokenHash: input.tokenHash,
				expiresAt: input.expiresAt,
				revokedAt: null,
				replacedById: null,
				createdAt: now,
				lastSeenAt: now,
				userAgent: input.userAgent ?? null
			});
		},

		async findSessionByTokenHash(tokenHash) {
			return [...sessions.values()].find((row) => row.tokenHash === tokenHash) ?? null;
		},

		async findSessionById(id) {
			return sessions.get(id) ?? null;
		},

		async listSessions(userId) {
			return [...sessions.values()].filter(
				(row) => row.userId === userId && !row.revokedAt && row.expiresAt.getTime() > Date.now()
			);
		},

		async revokeSession(id, replacedById) {
			const row = sessions.get(id);
			if (!row || row.revokedAt) return false;
			row.revokedAt = new Date();
			row.replacedById = replacedById;
			return true;
		},

		async revokeSessionForUser(id, userId) {
			const row = sessions.get(id);
			if (!row || row.userId !== userId || row.revokedAt) return false;
			row.revokedAt = new Date();
			return true;
		},

		async revokeAllSessions(userId) {
			for (const row of sessions.values()) {
				if (row.userId === userId && !row.revokedAt) row.revokedAt = new Date();
			}
		},

		async touchSession(id) {
			const row = sessions.get(id);
			if (row) row.lastSeenAt = new Date();
		},

		async createEmailVerificationToken(input: CreateSingleUseTokenInput) {
			const id = crypto.randomUUID();
			emailTokens.set(id, { id, ...input, usedAt: null, createdAt: new Date() });
		},

		async findEmailVerificationToken(tokenHash) {
			return [...emailTokens.values()].find((row) => row.tokenHash === tokenHash) ?? null;
		},

		async consumeEmailVerificationToken(id, userId) {
			const token = emailTokens.get(id);
			if (token) token.usedAt = new Date();
			const row = users.get(userId);
			if (row) row.emailVerified = true;
		},

		async latestEmailVerificationTokenAt(userId) {
			const times = [...emailTokens.values()]
				.filter((row) => row.userId === userId)
				.map((row) => row.createdAt.getTime());
			return times.length ? new Date(Math.max(...times)) : null;
		},

		async createPasswordResetToken(input: CreateSingleUseTokenInput) {
			const id = crypto.randomUUID();
			resetTokens.set(id, { id, ...input, usedAt: null, createdAt: new Date() });
		},

		async findPasswordResetToken(tokenHash) {
			return [...resetTokens.values()].find((row) => row.tokenHash === tokenHash) ?? null;
		},

		async latestPasswordResetTokenAt(userId) {
			const times = [...resetTokens.values()]
				.filter((row) => row.userId === userId)
				.map((row) => row.createdAt.getTime());
			return times.length ? new Date(Math.max(...times)) : null;
		},

		async completePasswordReset({ tokenId, userId, passwordHash }) {
			const token = resetTokens.get(tokenId);
			if (token) token.usedAt = new Date();
			const row = users.get(userId);
			if (row) row.passwordHash = passwordHash;
			for (const session of sessions.values()) {
				if (session.userId === userId && !session.revokedAt) session.revokedAt = new Date();
			}
		},

		async listDevices(userId) {
			return [...devices.values()].filter((row) => row.userId === userId);
		},

		async findDevice(userId, deviceHash) {
			return (
				[...devices.values()].find(
					(row) => row.userId === userId && row.deviceHash === deviceHash
				) ?? null
			);
		},

		async countDevices(userId) {
			return [...devices.values()].filter((row) => row.userId === userId).length;
		},

		async upsertDevice(input) {
			const existing = [...devices.values()].find(
				(row) => row.userId === input.userId && row.deviceHash === input.deviceHash
			);
			if (existing) {
				existing.lastSeenAt = new Date();
				return;
			}
			const id = crypto.randomUUID();
			const now = new Date();
			devices.set(id, {
				id,
				userId: input.userId,
				deviceHash: input.deviceHash,
				deviceLabel: input.deviceLabel,
				userAgent: input.userAgent ?? null,
				firstSeenAt: now,
				lastSeenAt: now
			});
		},

		async revokeDevice(userId, deviceId) {
			const row = devices.get(deviceId);
			if (!row || row.userId !== userId) return false;
			devices.delete(deviceId);
			return true;
		},

		async countRecentFailedLogins(login, since) {
			const needle = login.toLowerCase();
			return failedLogins.filter((row) => row.login === needle && row.at >= since).length;
		},

		async recordFailedLogin(login) {
			failedLogins.push({ login: login.toLowerCase(), at: new Date() });
		},

		async clearFailedLogins(login) {
			const needle = login.toLowerCase();
			for (let i = failedLogins.length - 1; i >= 0; i--) {
				if (failedLogins[i].login === needle) failedLogins.splice(i, 1);
			}
		}
	};
}
