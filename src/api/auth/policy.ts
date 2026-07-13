/** auth module — the knobs a host project is expected to disagree on. */

export type EmailVerificationPolicy =
	/** Login is refused with 403 until the address is verified (istudarne). */
	| 'required-for-login'
	/** Login works immediately; verification only gates features (visao-game). */
	| 'optional';

export type AuthPolicy = {
	emailVerification: EmailVerificationPolicy;

	/** Access tokens are stateless, so this is also the session-revocation lag. */
	accessTokenTtlSeconds: number;
	refreshTokenTtlSeconds: number;
	emailVerificationTtlSeconds: number;
	passwordResetTtlSeconds: number;

	/** Server-side floor between verification/reset emails for one address. */
	resendCooldownSeconds: number;

	/**
	 * How long a just-rotated refresh token keeps being accepted.
	 *
	 * Rotation is not atomic across parallel requests: a page load that fires
	 * several requests at once presents the same refresh token more than once.
	 * Without this window the second one looks like a stolen token and revokes
	 * every session the user has. Outside the window, reuse is still treated as
	 * theft and revokes everything.
	 */
	refreshReuseLeewaySeconds: number;

	/** Failed logins for one identifier before the lockout window kicks in. */
	maxFailedLoginAttempts: number;
	failedLoginWindowSeconds: number;
};

export const DEFAULT_AUTH_POLICY: AuthPolicy = {
	emailVerification: 'required-for-login',
	accessTokenTtlSeconds: 60 * 15,
	refreshTokenTtlSeconds: 60 * 60 * 24 * 30,
	emailVerificationTtlSeconds: 60 * 30,
	passwordResetTtlSeconds: 60 * 30,
	resendCooldownSeconds: 60,
	refreshReuseLeewaySeconds: 30,
	maxFailedLoginAttempts: 5,
	failedLoginWindowSeconds: 60
};

/** visao-game: verification unlocks the ranked and institutional boards, not the app. */
export const VISAO_AUTH_POLICY: AuthPolicy = {
	emailVerification: 'optional',
	// Short, because revoking a session cannot take effect any faster than this.
	accessTokenTtlSeconds: 60 * 5,
	refreshTokenTtlSeconds: DEFAULT_AUTH_POLICY.refreshTokenTtlSeconds,
	emailVerificationTtlSeconds: DEFAULT_AUTH_POLICY.emailVerificationTtlSeconds,
	passwordResetTtlSeconds: DEFAULT_AUTH_POLICY.passwordResetTtlSeconds,
	resendCooldownSeconds: DEFAULT_AUTH_POLICY.resendCooldownSeconds,
	refreshReuseLeewaySeconds: DEFAULT_AUTH_POLICY.refreshReuseLeewaySeconds,
	maxFailedLoginAttempts: DEFAULT_AUTH_POLICY.maxFailedLoginAttempts,
	failedLoginWindowSeconds: DEFAULT_AUTH_POLICY.failedLoginWindowSeconds
};
