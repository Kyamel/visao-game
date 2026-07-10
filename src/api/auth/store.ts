/**
 * auth module — the storage seam.
 *
 * The service never touches a database. A host project implements this
 * interface over its own schema, and that is the only persistence work needed
 * to port the module.
 *
 * `AuthProfile` is the part every project disagrees about (this one carries a
 * course and an institutional flag); it stays generic so the rest of the module
 * does not care.
 */

export type AuthProfile = Record<string, unknown>;

export type AuthUser<TProfile extends AuthProfile = AuthProfile> = {
	id: string;
	username: string;
	email: string | null;
	emailVerified: boolean;
	profile: TProfile;
};

export type CredentialsRecord<TProfile extends AuthProfile = AuthProfile> = {
	user: AuthUser<TProfile>;
	passwordHash: string;
};

export type CreateUserInput<TProfile extends AuthProfile = AuthProfile> = {
	username: string;
	email: string;
	passwordHash: string;
	profile: TProfile;
};

/** One row per signed-in device; the refresh token *is* the session. */
export type SessionRecord = {
	id: string;
	userId: string;
	expiresAt: Date;
	revokedAt: Date | null;
	/** Set when this token was rotated, pointing at its successor. */
	replacedById: string | null;
	createdAt: Date;
	lastSeenAt: Date;
	userAgent: string | null;
};

export type CreateSessionInput = {
	id: string;
	userId: string;
	tokenHash: string;
	expiresAt: Date;
	ipHash?: string | null;
	userAgent?: string | null;
};

export type SingleUseTokenRecord = {
	id: string;
	userId: string;
	expiresAt: Date;
	usedAt: Date | null;
	createdAt: Date;
};

export type CreateSingleUseTokenInput = {
	userId: string;
	tokenHash: string;
	expiresAt: Date;
};

export type DeviceRecord = {
	id: string;
	deviceLabel: string;
	userAgent: string | null;
	firstSeenAt: Date;
	lastSeenAt: Date;
};

export interface AuthStore<TProfile extends AuthProfile = AuthProfile> {
	findByLogin(login: string): Promise<CredentialsRecord<TProfile> | null>;
	findById(id: string): Promise<AuthUser<TProfile> | null>;
	usernameExists(username: string): Promise<boolean>;
	emailExists(email: string): Promise<boolean>;
	createUser(input: CreateUserInput<TProfile>): Promise<{ id: string }>;
	updatePassword(userId: string, passwordHash: string): Promise<void>;

	createSession(input: CreateSessionInput): Promise<void>;
	findSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null>;
	findSessionById(id: string): Promise<SessionRecord | null>;
	listSessions(userId: string): Promise<SessionRecord[]>;
	revokeSession(id: string, replacedById: string | null): Promise<boolean>;
	revokeSessionForUser(id: string, userId: string): Promise<boolean>;
	revokeAllSessions(userId: string): Promise<void>;
	touchSession(id: string): Promise<void>;

	createEmailVerificationToken(input: CreateSingleUseTokenInput): Promise<void>;
	findEmailVerificationToken(tokenHash: string): Promise<SingleUseTokenRecord | null>;
	consumeEmailVerificationToken(id: string, userId: string): Promise<void>;
	latestEmailVerificationTokenAt(userId: string): Promise<Date | null>;

	createPasswordResetToken(input: CreateSingleUseTokenInput): Promise<void>;
	findPasswordResetToken(tokenHash: string): Promise<SingleUseTokenRecord | null>;
	latestPasswordResetTokenAt(userId: string): Promise<Date | null>;
	/** Consume the token, set the password, and drop every session, atomically. */
	completePasswordReset(input: {
		tokenId: string;
		userId: string;
		passwordHash: string;
	}): Promise<void>;

	listDevices(userId: string): Promise<DeviceRecord[]>;
	findDevice(userId: string, deviceHash: string): Promise<DeviceRecord | null>;
	countDevices(userId: string): Promise<number>;
	upsertDevice(input: {
		userId: string;
		deviceHash: string;
		deviceLabel: string;
		userAgent?: string | null;
		ipHash?: string | null;
	}): Promise<void>;
	revokeDevice(userId: string, deviceId: string): Promise<boolean>;

	countRecentFailedLogins(login: string, since: Date): Promise<number>;
	recordFailedLogin(login: string): Promise<void>;
	clearFailedLogins(login: string): Promise<void>;
}
