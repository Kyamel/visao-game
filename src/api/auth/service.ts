/**
 * auth module — business logic.
 *
 * Model: stateless HS256 access tokens plus opaque refresh tokens, SHA-256
 * hashed at rest and rotated on every refresh. Presenting an already-rotated
 * token is treated as theft and revokes every session — except inside the
 * leeway window, where it is just a racing request (see policy.ts).
 *
 * Nothing here imports a framework. Errors are `AuthError`; the host maps them.
 */

import { generateOpaqueToken, hashPassword, sha256Base64Url, verifyPassword } from './crypto';
import { AuthError } from './errors';
import { signAccessToken, verifyAccessToken, type AccessTokenClaims } from './jwt';
import type { AuthPolicy } from './policy';
import type { AuthProfile, AuthStore, AuthUser, SessionRecord } from './store';

export type AuthTokens = {
	accessToken: string;
	refreshToken: string;
	expiresIn: number;
	tokenType: 'Bearer';
};

export type DeviceContext = {
	deviceHash: string;
	deviceLabel: string;
	userAgent?: string | null;
	ipHash?: string | null;
};

export type LoginResult<TProfile extends AuthProfile = AuthProfile> = {
	user: AuthUser<TProfile>;
	tokens: AuthTokens;
	/** True when this device had never signed in before and others already had. */
	newDeviceAlert: boolean;
};

export type AuthServiceDeps<TProfile extends AuthProfile = AuthProfile> = {
	store: AuthStore<TProfile>;
	policy: AuthPolicy;
	jwtSecret: string;
};

const seconds = (n: number) => n * 1000;

/** Guard against a cycle or an absurd chain of racing replays. */
const MAX_ROTATION_CHAIN = 10;

export function createAuthService<TProfile extends AuthProfile = AuthProfile>({
	store,
	policy,
	jwtSecret
}: AuthServiceDeps<TProfile>) {
	async function issueTokens(
		userId: string,
		device?: DeviceContext
	): Promise<{ tokens: AuthTokens; sessionId: string }> {
		const sessionId = crypto.randomUUID();
		const refreshToken = generateOpaqueToken();

		await store.createSession({
			id: sessionId,
			userId,
			tokenHash: await sha256Base64Url(refreshToken),
			expiresAt: new Date(Date.now() + seconds(policy.refreshTokenTtlSeconds)),
			ipHash: device?.ipHash ?? null,
			userAgent: device?.userAgent ?? null
		});

		return {
			sessionId,
			tokens: {
				accessToken: await signAccessToken(
					jwtSecret,
					{ sub: userId, sid: sessionId },
					policy.accessTokenTtlSeconds
				),
				refreshToken,
				expiresIn: policy.accessTokenTtlSeconds,
				tokenType: 'Bearer'
			}
		};
	}

	async function issueSingleUseToken(
		userId: string,
		kind: 'email-verification' | 'password-reset'
	): Promise<string> {
		const token = generateOpaqueToken();
		const input = {
			userId,
			tokenHash: await sha256Base64Url(token),
			expiresAt: new Date(
				Date.now() +
					seconds(
						kind === 'email-verification'
							? policy.emailVerificationTtlSeconds
							: policy.passwordResetTtlSeconds
					)
			)
		};

		if (kind === 'email-verification') await store.createEmailVerificationToken(input);
		else await store.createPasswordResetToken(input);

		return token;
	}

	/**
	 * A rotated token replayed within the leeway window is a parallel request,
	 * not theft.
	 *
	 * `replacedById` is what separates the two cases: rotation records a
	 * successor, while logout and explicit revocation do not. Without that check
	 * the leeway would keep a deliberately revoked session alive for the length
	 * of the window.
	 */
	function isRacingReplay(session: SessionRecord): boolean {
		if (!session.revokedAt || session.replacedById === null) return false;
		const age = Date.now() - session.revokedAt.getTime();
		return age >= 0 && age <= seconds(policy.refreshReuseLeewaySeconds);
	}

	/** Follows `replacedById` to the one session in the chain still alive. */
	async function followChain(from: SessionRecord): Promise<SessionRecord | null> {
		let current: SessionRecord | null = from;

		// A chain longer than this means something is wrong; refuse rather than loop.
		for (let hop = 0; hop < MAX_ROTATION_CHAIN && current; hop++) {
			if (!current.revokedAt) return current;
			if (current.replacedById === null) return null;
			current = await store.findSessionById(current.replacedById);
		}

		return null;
	}

	return {
		async register(input: {
			username: string;
			email: string;
			password: string;
			profile: TProfile;
			device: DeviceContext;
		}): Promise<{ user: AuthUser<TProfile>; tokens: AuthTokens; verificationToken: string }> {
			if (await store.usernameExists(input.username)) {
				throw new AuthError(409, 'Nome de jogador indisponivel.', 'username_taken');
			}
			if (await store.emailExists(input.email)) {
				throw new AuthError(409, 'Email ja cadastrado.', 'email_taken');
			}

			const { id } = await store.createUser({
				username: input.username,
				email: input.email,
				passwordHash: await hashPassword(input.password),
				profile: input.profile
			});

			await store.upsertDevice({ userId: id, ...input.device });

			const user = await store.findById(id);
			if (!user) throw new AuthError(400, 'Falha ao criar a conta.', 'user_missing');

			return {
				user,
				tokens: (await issueTokens(id, input.device)).tokens,
				verificationToken: await issueSingleUseToken(id, 'email-verification')
			};
		},

		async login(input: {
			login: string;
			password: string;
			device: DeviceContext;
		}): Promise<LoginResult<TProfile>> {
			const since = new Date(Date.now() - seconds(policy.failedLoginWindowSeconds));
			const failures = await store.countRecentFailedLogins(input.login, since);
			if (failures >= policy.maxFailedLoginAttempts) {
				throw new AuthError(
					429,
					'Muitas tentativas. Redefina sua senha ou tente novamente em 1 minuto.',
					'too_many_attempts'
				);
			}

			const record = await store.findByLogin(input.login);
			// Hash a dummy password when the account is unknown so the response time
			// does not reveal whether it exists.
			const passwordHash = record?.passwordHash ?? (await hashPassword('placeholder'));
			const matches = await verifyPassword(input.password, passwordHash);

			if (!record || !matches) {
				await store.recordFailedLogin(input.login);
				throw new AuthError(401, 'Credenciais inválidas.', 'invalid_credentials');
			}

			if (policy.emailVerification === 'required-for-login' && !record.user.emailVerified) {
				throw new AuthError(403, 'Verifique seu email antes de entrar.', 'email_not_verified');
			}

			await store.clearFailedLogins(input.login);

			const known = await store.findDevice(record.user.id, input.device.deviceHash);
			const newDeviceAlert = !known && (await store.countDevices(record.user.id)) > 0;
			await store.upsertDevice({ userId: record.user.id, ...input.device });

			return {
				user: record.user,
				tokens: (await issueTokens(record.user.id, input.device)).tokens,
				newDeviceAlert
			};
		},

		/**
		 * Rotates the refresh token. The presented one is revoked and points at
		 * its successor, so a later replay can be recognised.
		 */
		async refresh(
			refreshToken: string,
			device?: DeviceContext
		): Promise<{ user: AuthUser<TProfile>; tokens: AuthTokens }> {
			const presented = await store.findSessionByTokenHash(await sha256Base64Url(refreshToken));
			if (!presented) throw new AuthError(401, 'Sessao invalida.', 'invalid_session');

			let session = presented;

			if (presented.revokedAt) {
				if (presented.replacedById === null) {
					// Signed out, or revoked from the sessions screen. Deliberate, so
					// there is nothing to punish — just refuse.
					throw new AuthError(401, 'Sessao revogada.', 'session_revoked');
				}
				if (!isRacingReplay(presented)) {
					// A rotated token surfacing this late means it leaked.
					await store.revokeAllSessions(presented.userId);
					throw new AuthError(401, 'Sessao revogada.', 'session_reused');
				}

				// A racing request. Rotating it again would fork the chain and leave
				// an orphan session alive for its full lifetime — visible to the user
				// as a device that does not exist. Walk forward to the live end of the
				// chain and rotate *that* instead, so one device keeps one session.
				const live = await followChain(presented);
				if (!live) throw new AuthError(401, 'Sessao revogada.', 'session_revoked');
				session = live;
			}

			if (session.expiresAt.getTime() <= Date.now()) {
				throw new AuthError(401, 'Sessao expirada.', 'session_expired');
			}

			const user = await store.findById(session.userId);
			if (!user) throw new AuthError(401, 'Sessao invalida.', 'invalid_session');

			const { tokens, sessionId } = await issueTokens(session.userId, device);
			await store.revokeSession(session.id, sessionId);

			return { user, tokens };
		},

		/** Verifies a stateless access token. No database round-trip. */
		async authenticate(accessToken: string): Promise<AccessTokenClaims | null> {
			return verifyAccessToken(jwtSecret, accessToken);
		},

		async loadUser(userId: string): Promise<AuthUser<TProfile> | null> {
			return store.findById(userId);
		},

		async logout(refreshToken: string | null): Promise<void> {
			if (!refreshToken) return;
			const session = await store.findSessionByTokenHash(await sha256Base64Url(refreshToken));
			if (session && !session.revokedAt) await store.revokeSession(session.id, null);
		},

		async listSessions(userId: string, currentSessionId: string | null) {
			const sessions = await store.listSessions(userId);
			return sessions.map((session) => ({
				id: session.id,
				userAgent: session.userAgent,
				createdAt: session.createdAt,
				lastSeenAt: session.lastSeenAt,
				expiresAt: session.expiresAt,
				isCurrent: session.id === currentSessionId
			}));
		},

		async revokeSession(userId: string, sessionId: string): Promise<void> {
			const revoked = await store.revokeSessionForUser(sessionId, userId);
			if (!revoked) throw new AuthError(404, 'Sessao nao encontrada.', 'session_not_found');
		},

		async listDevices(userId: string) {
			return store.listDevices(userId);
		},

		async revokeDevice(userId: string, deviceId: string): Promise<void> {
			const revoked = await store.revokeDevice(userId, deviceId);
			if (!revoked) throw new AuthError(404, 'Dispositivo nao encontrado.', 'device_not_found');
		},

		async verifyEmail(token: string): Promise<void> {
			const record = await store.findEmailVerificationToken(await sha256Base64Url(token));
			if (!record || record.usedAt || record.expiresAt.getTime() <= Date.now()) {
				throw new AuthError(400, 'Link invalido ou expirado.', 'invalid_token');
			}
			await store.consumeEmailVerificationToken(record.id, record.userId);
		},

		/**
		 * Returns null when the account is unknown, already verified, or asked
		 * again too soon. The route answers the same either way, so nothing leaks.
		 */
		async requestEmailVerification(
			userId: string
		): Promise<{ user: AuthUser<TProfile>; token: string } | null> {
			const user = await store.findById(userId);
			if (!user || user.emailVerified || !user.email) return null;

			const lastIssuedAt = await store.latestEmailVerificationTokenAt(userId);
			if (
				lastIssuedAt &&
				Date.now() - lastIssuedAt.getTime() < seconds(policy.resendCooldownSeconds)
			) {
				throw new AuthError(429, 'Aguarde antes de solicitar outro email.', 'resend_cooldown');
			}

			return { user, token: await issueSingleUseToken(userId, 'email-verification') };
		},

		async requestPasswordReset(
			login: string
		): Promise<{ user: AuthUser<TProfile>; token: string } | null> {
			const record = await store.findByLogin(login);
			if (!record?.user.email) return null;

			const lastIssuedAt = await store.latestPasswordResetTokenAt(record.user.id);
			if (
				lastIssuedAt &&
				Date.now() - lastIssuedAt.getTime() < seconds(policy.resendCooldownSeconds)
			) {
				throw new AuthError(429, 'Aguarde antes de solicitar outro email.', 'resend_cooldown');
			}

			return {
				user: record.user,
				token: await issueSingleUseToken(record.user.id, 'password-reset')
			};
		},

		/** Consumes the token, sets the password, and signs every device out. */
		async confirmPasswordReset(token: string, password: string): Promise<void> {
			const record = await store.findPasswordResetToken(await sha256Base64Url(token));
			if (!record || record.usedAt || record.expiresAt.getTime() <= Date.now()) {
				throw new AuthError(400, 'Link invalido ou expirado.', 'invalid_token');
			}

			await store.completePasswordReset({
				tokenId: record.id,
				userId: record.userId,
				passwordHash: await hashPassword(password)
			});
		},

		async touchSession(sessionId: string): Promise<void> {
			await store.touchSession(sessionId);
		}
	};
}

export type AuthService<TProfile extends AuthProfile = AuthProfile> = ReturnType<
	typeof createAuthService<TProfile>
>;
