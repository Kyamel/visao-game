import { describe, expect, it, vi } from 'vitest';
import { AuthError } from './errors';
import { createMemoryAuthStore } from './memory-store';
import { DEFAULT_AUTH_POLICY, VISAO_AUTH_POLICY, type AuthPolicy } from './policy';
import { createAuthService } from './service';

type Profile = { course: string };

const JWT_SECRET = 'test-secret-not-a-real-one';
const DEVICE = { deviceHash: 'chrome-hash', deviceLabel: 'Chrome on Linux', userAgent: 'Chrome' };
const OTHER_DEVICE = { deviceHash: 'firefox-hash', deviceLabel: 'Firefox on Mac', userAgent: 'FF' };

const ACCOUNT = {
	username: 'tester',
	email: 'tester@example.com',
	password: 'correct horse battery',
	profile: { course: 'sistemas-informacao' }
};

function build(policy: AuthPolicy = VISAO_AUTH_POLICY) {
	const store = createMemoryAuthStore<Profile>();
	const service = createAuthService<Profile>({ store, policy, jwtSecret: JWT_SECRET });
	return { store, service };
}

async function captureAuthError(promise: Promise<unknown>): Promise<AuthError> {
	try {
		await promise;
	} catch (err) {
		if (err instanceof AuthError) return err;
		throw err;
	}
	throw new Error('expected the call to reject with an AuthError');
}

async function expectAuthError(promise: Promise<unknown>, status: number, code?: string) {
	const err = await captureAuthError(promise);
	expect(err.status).toBe(status);
	if (code) expect(err.code).toBe(code);
}

describe('auth service', () => {
	describe('register', () => {
		it('creates the account, trusts the device, and mints a verification token', async () => {
			const { service, store } = build();

			const result = await service.register({ ...ACCOUNT, device: DEVICE });

			expect(result.user.username).toBe('tester');
			expect(result.user.emailVerified).toBe(false);
			expect(result.tokens.tokenType).toBe('Bearer');
			expect(result.verificationToken).toMatch(/^[A-Za-z0-9_-]+$/);
			expect(await store.countDevices(result.user.id)).toBe(1);
		});

		it('refuses a duplicate username or email', async () => {
			const { service } = build();
			await service.register({ ...ACCOUNT, device: DEVICE });

			await expectAuthError(
				service.register({ ...ACCOUNT, email: 'other@example.com', device: DEVICE }),
				409,
				'username_taken'
			);
			await expectAuthError(
				service.register({ ...ACCOUNT, username: 'other', device: DEVICE }),
				409,
				'email_taken'
			);
		});
	});

	describe('login', () => {
		it('accepts the right password', async () => {
			const { service } = build();
			await service.register({ ...ACCOUNT, device: DEVICE });

			const result = await service.login({
				login: ACCOUNT.username,
				password: ACCOUNT.password,
				device: DEVICE
			});

			expect(result.user.username).toBe('tester');
			expect(result.newDeviceAlert).toBe(false);
		});

		it('rejects the wrong password', async () => {
			const { service } = build();
			await service.register({ ...ACCOUNT, device: DEVICE });

			await expectAuthError(
				service.login({ login: ACCOUNT.username, password: 'nope nope nope', device: DEVICE }),
				401,
				'invalid_credentials'
			);
		});

		it('answers an unknown account exactly like a wrong password', async () => {
			const { service } = build();
			await service.register({ ...ACCOUNT, device: DEVICE });

			const wrong = await captureAuthError(
				service.login({ login: ACCOUNT.username, password: 'nope nope nope', device: DEVICE })
			);
			const ghost = await captureAuthError(
				service.login({ login: 'ghost', password: 'nope nope nope', device: DEVICE })
			);

			expect(ghost.status).toBe(wrong.status);
			expect(ghost.message).toBe(wrong.message);
			expect(ghost.code).toBe(wrong.code);
		});

		it('locks out after the configured number of failures', async () => {
			const { service } = build();
			await service.register({ ...ACCOUNT, device: DEVICE });

			for (let i = 0; i < VISAO_AUTH_POLICY.maxFailedLoginAttempts; i++) {
				await expectAuthError(
					service.login({ login: ACCOUNT.username, password: 'nope nope nope', device: DEVICE }),
					401
				);
			}

			await expectAuthError(
				service.login({ login: ACCOUNT.username, password: ACCOUNT.password, device: DEVICE }),
				429,
				'too_many_attempts'
			);
		});

		it('flags a sign-in from a device the account has never used', async () => {
			const { service } = build();
			await service.register({ ...ACCOUNT, device: DEVICE });

			const result = await service.login({
				login: ACCOUNT.username,
				password: ACCOUNT.password,
				device: OTHER_DEVICE
			});

			expect(result.newDeviceAlert).toBe(true);
		});
	});

	describe('email verification policy', () => {
		it('lets an unverified account in when verification is optional', async () => {
			const { service } = build(VISAO_AUTH_POLICY);
			await service.register({ ...ACCOUNT, device: DEVICE });

			const result = await service.login({
				login: ACCOUNT.username,
				password: ACCOUNT.password,
				device: DEVICE
			});

			expect(result.user.emailVerified).toBe(false);
			expect(result.tokens.accessToken).toBeTruthy();
		});

		it('refuses an unverified account when verification is required', async () => {
			const { service } = build(DEFAULT_AUTH_POLICY);
			await service.register({ ...ACCOUNT, device: DEVICE });

			await expectAuthError(
				service.login({ login: ACCOUNT.username, password: ACCOUNT.password, device: DEVICE }),
				403,
				'email_not_verified'
			);
		});

		it('lets the same account in once the address is verified', async () => {
			const { service } = build(DEFAULT_AUTH_POLICY);
			const registered = await service.register({ ...ACCOUNT, device: DEVICE });

			await service.verifyEmail(registered.verificationToken);
			const result = await service.login({
				login: ACCOUNT.username,
				password: ACCOUNT.password,
				device: DEVICE
			});

			expect(result.user.emailVerified).toBe(true);
		});
	});

	describe('refresh rotation', () => {
		it('issues a new pair and keeps the account signed in', async () => {
			const { service } = build();
			const registered = await service.register({ ...ACCOUNT, device: DEVICE });

			const rotated = await service.refresh(registered.tokens.refreshToken, DEVICE);

			expect(rotated.tokens.refreshToken).not.toBe(registered.tokens.refreshToken);
			expect(rotated.user.id).toBe(registered.user.id);
		});

		it('tolerates a racing request replaying the token inside the leeway window', async () => {
			// Two parallel requests present the same refresh token; the second must
			// not be mistaken for theft.
			const { service, store } = build();
			const registered = await service.register({ ...ACCOUNT, device: DEVICE });

			const first = await service.refresh(registered.tokens.refreshToken, DEVICE);
			const second = await service.refresh(registered.tokens.refreshToken, DEVICE);

			expect(second.user.id).toBe(registered.user.id);
			expect(second.tokens.refreshToken).not.toBe(first.tokens.refreshToken);

			// Crucially, nothing was nuked.
			const active = await store.listSessions(registered.user.id);
			expect(active.length).toBeGreaterThan(0);
		});

		it('does not fork the chain: one device keeps exactly one session', async () => {
			// Rotating the replayed token again would leave the first successor alive
			// with nobody holding it — a phantom device on the sessions screen.
			const { service, store } = build();
			const registered = await service.register({ ...ACCOUNT, device: DEVICE });

			await service.refresh(registered.tokens.refreshToken, DEVICE);
			await service.refresh(registered.tokens.refreshToken, DEVICE);
			await service.refresh(registered.tokens.refreshToken, DEVICE);

			expect(await store.listSessions(registered.user.id)).toHaveLength(1);
		});

		it('keeps the newest token usable after a racing replay', async () => {
			const { service } = build();
			const registered = await service.register({ ...ACCOUNT, device: DEVICE });

			await service.refresh(registered.tokens.refreshToken, DEVICE);
			const racing = await service.refresh(registered.tokens.refreshToken, DEVICE);

			// Whichever response the browser stored last must still work.
			const next = await service.refresh(racing.tokens.refreshToken, DEVICE);
			expect(next.user.id).toBe(registered.user.id);
		});

		it('treats a replay after the leeway window as theft and revokes everything', async () => {
			vi.useFakeTimers();
			try {
				const { service, store } = build();
				const registered = await service.register({ ...ACCOUNT, device: DEVICE });
				await service.refresh(registered.tokens.refreshToken, DEVICE);

				vi.setSystemTime(Date.now() + (VISAO_AUTH_POLICY.refreshReuseLeewaySeconds + 5) * 1000);

				await expectAuthError(
					service.refresh(registered.tokens.refreshToken, DEVICE),
					401,
					'session_reused'
				);

				const active = await store.listSessions(registered.user.id);
				expect(active).toHaveLength(0);
			} finally {
				vi.useRealTimers();
			}
		});

		it('refuses an unknown refresh token', async () => {
			const { service } = build();
			await expectAuthError(service.refresh('not-a-token'), 401, 'invalid_session');
		});

		it('refuses an expired refresh token', async () => {
			vi.useFakeTimers();
			try {
				const { service } = build();
				const registered = await service.register({ ...ACCOUNT, device: DEVICE });

				vi.setSystemTime(Date.now() + (VISAO_AUTH_POLICY.refreshTokenTtlSeconds + 60) * 1000);

				await expectAuthError(
					service.refresh(registered.tokens.refreshToken),
					401,
					'session_expired'
				);
			} finally {
				vi.useRealTimers();
			}
		});
	});

	describe('sessions and devices', () => {
		it('lists sessions and marks the one the caller is using', async () => {
			const { service } = build();
			const registered = await service.register({ ...ACCOUNT, device: DEVICE });
			await service.login({
				login: ACCOUNT.username,
				password: ACCOUNT.password,
				device: OTHER_DEVICE
			});

			const claims = await service.authenticate(registered.tokens.accessToken);
			const sessions = await service.listSessions(registered.user.id, claims!.sid);

			expect(sessions).toHaveLength(2);
			expect(sessions.filter((s) => s.isCurrent)).toHaveLength(1);
		});

		it('refuses to revoke a session owned by another account', async () => {
			const { service } = build();
			const victim = await service.register({ ...ACCOUNT, device: DEVICE });
			const attacker = await service.register({
				...ACCOUNT,
				username: 'mallory',
				email: 'm@example.com',
				device: DEVICE
			});

			const claims = await service.authenticate(victim.tokens.accessToken);
			await expectAuthError(
				service.revokeSession(attacker.user.id, claims!.sid),
				404,
				'session_not_found'
			);
		});

		it('stops a revoked session from refreshing, immediately', async () => {
			// The leeway window must not resurrect a session the user just revoked.
			const { service } = build();
			const registered = await service.register({ ...ACCOUNT, device: DEVICE });
			const claims = await service.authenticate(registered.tokens.accessToken);

			await service.revokeSession(registered.user.id, claims!.sid);

			await expectAuthError(
				service.refresh(registered.tokens.refreshToken, DEVICE),
				401,
				'session_revoked'
			);
		});

		it('does not punish the other devices when one session is revoked', async () => {
			// Refusing the revoked token is right; nuking the account is not.
			const { service, store } = build();
			const registered = await service.register({ ...ACCOUNT, device: DEVICE });
			await service.login({
				login: ACCOUNT.username,
				password: ACCOUNT.password,
				device: OTHER_DEVICE
			});
			const claims = await service.authenticate(registered.tokens.accessToken);

			await service.revokeSession(registered.user.id, claims!.sid);
			await service.refresh(registered.tokens.refreshToken, DEVICE).catch(() => {});

			expect(await store.listSessions(registered.user.id)).toHaveLength(1);
		});
	});

	describe('password reset', () => {
		it('changes the password and signs every device out', async () => {
			const { service, store } = build();
			const registered = await service.register({ ...ACCOUNT, device: DEVICE });

			const request = await service.requestPasswordReset(ACCOUNT.username);
			await service.confirmPasswordReset(request!.token, 'a brand new secret');

			expect(await store.listSessions(registered.user.id)).toHaveLength(0);

			await expectAuthError(
				service.login({ login: ACCOUNT.username, password: ACCOUNT.password, device: DEVICE }),
				401
			);
			const relogin = await service.login({
				login: ACCOUNT.username,
				password: 'a brand new secret',
				device: DEVICE
			});
			expect(relogin.user.id).toBe(registered.user.id);
		});

		it('says nothing about an unknown login', async () => {
			const { service } = build();
			expect(await service.requestPasswordReset('ghost')).toBeNull();
		});

		it('burns the reset token', async () => {
			const { service } = build();
			await service.register({ ...ACCOUNT, device: DEVICE });
			const request = await service.requestPasswordReset(ACCOUNT.username);

			await service.confirmPasswordReset(request!.token, 'a brand new secret');
			await expectAuthError(
				service.confirmPasswordReset(request!.token, 'yet another secret'),
				400,
				'invalid_token'
			);
		});

		it('enforces the resend cooldown', async () => {
			const { service } = build();
			await service.register({ ...ACCOUNT, device: DEVICE });

			await service.requestPasswordReset(ACCOUNT.username);
			await expectAuthError(service.requestPasswordReset(ACCOUNT.username), 429, 'resend_cooldown');
		});
	});

	describe('email verification', () => {
		it('burns the verification token', async () => {
			const { service } = build();
			const registered = await service.register({ ...ACCOUNT, device: DEVICE });

			await service.verifyEmail(registered.verificationToken);
			expect((await service.loadUser(registered.user.id))?.emailVerified).toBe(true);

			await expectAuthError(
				service.verifyEmail(registered.verificationToken),
				400,
				'invalid_token'
			);
		});

		it('refuses an expired verification token', async () => {
			vi.useFakeTimers();
			try {
				const { service } = build();
				const registered = await service.register({ ...ACCOUNT, device: DEVICE });

				vi.setSystemTime(Date.now() + (VISAO_AUTH_POLICY.emailVerificationTtlSeconds + 60) * 1000);

				await expectAuthError(
					service.verifyEmail(registered.verificationToken),
					400,
					'invalid_token'
				);
			} finally {
				vi.useRealTimers();
			}
		});
	});

	describe('logout', () => {
		it('revokes only the presented session', async () => {
			const { service, store } = build();
			const registered = await service.register({ ...ACCOUNT, device: DEVICE });
			await service.login({
				login: ACCOUNT.username,
				password: ACCOUNT.password,
				device: OTHER_DEVICE
			});

			await service.logout(registered.tokens.refreshToken);

			expect(await store.listSessions(registered.user.id)).toHaveLength(1);
		});

		it('does nothing without a token', async () => {
			const { service } = build();
			await expect(service.logout(null)).resolves.toBeUndefined();
		});

		it('stops the signed-out token from refreshing, immediately', async () => {
			const { service } = build();
			const registered = await service.register({ ...ACCOUNT, device: DEVICE });

			await service.logout(registered.tokens.refreshToken);

			await expectAuthError(
				service.refresh(registered.tokens.refreshToken, DEVICE),
				401,
				'session_revoked'
			);
		});
	});
});
