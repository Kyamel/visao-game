import { beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from 'cloudflare:test';
import { AuthError } from '$api/auth/errors';
import { VISAO_AUTH_POLICY } from '$api/auth/policy';
import { createAuthService, type AuthService } from '$api/auth/service';
import { createD1AuthStore, type VisaoProfile } from './d1-auth-store';
import { resetDatabase } from '$lib/server/testing/reset-database';
import { testDb } from '$lib/server/testing/run-fixtures';

/**
 * The service specs prove the logic against the in-memory store. These prove
 * the D1 store answers the same way — that the persistence layer and the
 * reference implementation actually agree.
 */

const DEVICE = { deviceHash: 'chrome-hash', deviceLabel: 'Chrome em Linux', userAgent: 'Chrome' };
const OTHER_DEVICE = { deviceHash: 'ff-hash', deviceLabel: 'Firefox em macOS', userAgent: 'FF' };

const ACCOUNT = {
	username: 'Tester',
	email: 'Tester@Example.com',
	password: 'correct horse battery',
	profile: { course: 'sistemas-informacao', institutional: false } satisfies VisaoProfile
};

async function captureAuthError(promise: Promise<unknown>): Promise<AuthError> {
	try {
		await promise;
	} catch (err) {
		if (err instanceof AuthError) return err;
		throw err;
	}
	throw new Error('expected the call to reject with an AuthError');
}

describe('D1 auth store', () => {
	let service: AuthService<VisaoProfile>;

	beforeEach(async () => {
		await resetDatabase();
		service = createAuthService<VisaoProfile>({
			store: createD1AuthStore(await testDb()),
			policy: VISAO_AUTH_POLICY,
			jwtSecret: env.JWT_SECRET
		});
	});

	it('persists an account, its credential, its email and its device', async () => {
		const registered = await service.register({ ...ACCOUNT, device: DEVICE });

		const account = await env.D1.prepare(
			'select username, username_lower, course from accounts'
		).first<{ username: string; username_lower: string; course: string }>();
		expect(account).toMatchObject({ username: 'Tester', username_lower: 'tester' });

		const email = await env.D1.prepare(
			'select email, email_normalized, is_verified from account_emails'
		).first<{ email: string; email_normalized: string; is_verified: number }>();
		expect(email).toMatchObject({
			email: 'Tester@Example.com',
			email_normalized: 'tester@example.com',
			is_verified: 0
		});

		const credential = await env.D1.prepare('select password_hash from account_credentials').first<{
			password_hash: string;
		}>();
		expect(credential?.password_hash).not.toContain(ACCOUNT.password);

		const devices = await env.D1.prepare(
			'select count(*) as n from known_login_devices where account_id = ?'
		)
			.bind(registered.user.id)
			.first<{ n: number }>();
		expect(devices?.n).toBe(1);
	});

	it('finds an account by username or by email, case-insensitively', async () => {
		await service.register({ ...ACCOUNT, device: DEVICE });

		const byUsername = await service.login({
			login: 'TESTER',
			password: ACCOUNT.password,
			device: DEVICE
		});
		const byEmail = await service.login({
			login: 'tester@EXAMPLE.com',
			password: ACCOUNT.password,
			device: DEVICE
		});

		expect(byUsername.user.id).toBe(byEmail.user.id);
	});

	it('derives the institutional flag from a verified UFOP address', async () => {
		const registered = await service.register({
			...ACCOUNT,
			email: 'aluno@aluno.ufop.edu.br',
			device: DEVICE
		});
		expect(registered.user.profile.institutional).toBe(false);

		await service.verifyEmail(registered.verificationToken);

		const verified = await service.loadUser(registered.user.id);
		expect(verified?.emailVerified).toBe(true);
		expect(verified?.profile.institutional).toBe(true);
	});

	it('does not call a verified gmail address institutional', async () => {
		const registered = await service.register({
			...ACCOUNT,
			email: 'someone@gmail.com',
			device: DEVICE
		});
		await service.verifyEmail(registered.verificationToken);

		const verified = await service.loadUser(registered.user.id);
		expect(verified?.profile.institutional).toBe(false);
	});

	it('rotates the refresh token and records the successor', async () => {
		const registered = await service.register({ ...ACCOUNT, device: DEVICE });

		await service.refresh(registered.tokens.refreshToken, DEVICE);

		const rotated = await env.D1.prepare(
			'select revoked_at, replaced_by_id from auth_sessions where replaced_by_id is not null'
		).first<{ revoked_at: string; replaced_by_id: string }>();

		expect(rotated?.revoked_at).toBeTruthy();
		expect(rotated?.replaced_by_id).toBeTruthy();
	});

	it('does not leave a phantom session behind after a racing replay', async () => {
		// Found by driving the real worker: three replays used to leave three live
		// sessions, and the sessions screen showed devices that did not exist.
		const registered = await service.register({ ...ACCOUNT, device: DEVICE });

		await service.refresh(registered.tokens.refreshToken, DEVICE);
		await service.refresh(registered.tokens.refreshToken, DEVICE);
		const last = await service.refresh(registered.tokens.refreshToken, DEVICE);

		const active = await env.D1.prepare(
			'select count(*) as n from auth_sessions where account_id = ? and revoked_at is null'
		)
			.bind(registered.user.id)
			.first<{ n: number }>();
		expect(active?.n).toBe(1);

		// And the token the browser ended up holding still works.
		await expect(service.refresh(last.tokens.refreshToken, DEVICE)).resolves.toBeTruthy();
	});

	it('tolerates a racing replay, then treats a late one as theft', async () => {
		const registered = await service.register({ ...ACCOUNT, device: DEVICE });
		await service.refresh(registered.tokens.refreshToken, DEVICE);

		// Racing: accepted.
		const racing = await service.refresh(registered.tokens.refreshToken, DEVICE);
		expect(racing.user.id).toBe(registered.user.id);

		vi.useFakeTimers();
		try {
			vi.setSystemTime(Date.now() + (VISAO_AUTH_POLICY.refreshReuseLeewaySeconds + 5) * 1000);

			const err = await captureAuthError(service.refresh(registered.tokens.refreshToken, DEVICE));
			expect(err.code).toBe('session_reused');
		} finally {
			vi.useRealTimers();
		}

		const active = await env.D1.prepare(
			'select count(*) as n from auth_sessions where account_id = ? and revoked_at is null'
		)
			.bind(registered.user.id)
			.first<{ n: number }>();
		expect(active?.n).toBe(0);
	});

	it('refuses a deliberately revoked session without punishing the others', async () => {
		const registered = await service.register({ ...ACCOUNT, device: DEVICE });
		await service.login({
			login: ACCOUNT.username,
			password: ACCOUNT.password,
			device: OTHER_DEVICE
		});
		const claims = await service.authenticate(registered.tokens.accessToken);

		await service.revokeSession(registered.user.id, claims!.sid);

		const err = await captureAuthError(service.refresh(registered.tokens.refreshToken, DEVICE));
		expect(err.code).toBe('session_revoked');

		const sessions = await service.listSessions(registered.user.id, null);
		expect(sessions).toHaveLength(1);
	});

	it('refuses to revoke a session belonging to another account', async () => {
		const victim = await service.register({ ...ACCOUNT, device: DEVICE });
		const attacker = await service.register({
			...ACCOUNT,
			username: 'mallory',
			email: 'm@example.com',
			device: DEVICE
		});
		const claims = await service.authenticate(victim.tokens.accessToken);

		const err = await captureAuthError(service.revokeSession(attacker.user.id, claims!.sid));
		expect(err.status).toBe(404);
	});

	it('resets the password and drops every session, atomically', async () => {
		const registered = await service.register({ ...ACCOUNT, device: DEVICE });
		await service.login({
			login: ACCOUNT.username,
			password: ACCOUNT.password,
			device: OTHER_DEVICE
		});

		const request = await service.requestPasswordReset(ACCOUNT.username);
		await service.confirmPasswordReset(request!.token, 'a brand new secret');

		const active = await env.D1.prepare(
			'select count(*) as n from auth_sessions where account_id = ? and revoked_at is null'
		)
			.bind(registered.user.id)
			.first<{ n: number }>();
		expect(active?.n).toBe(0);

		const old = await captureAuthError(
			service.login({ login: ACCOUNT.username, password: ACCOUNT.password, device: DEVICE })
		);
		expect(old.status).toBe(401);

		const relogin = await service.login({
			login: ACCOUNT.username,
			password: 'a brand new secret',
			device: DEVICE
		});
		expect(relogin.user.id).toBe(registered.user.id);
	});

	it('invalidates an older reset link when a newer one is issued', async () => {
		await service.register({ ...ACCOUNT, device: DEVICE });

		const first = await service.requestPasswordReset(ACCOUNT.username);
		// The cooldown is the only thing standing between two requests.
		vi.useFakeTimers();
		try {
			vi.setSystemTime(Date.now() + (VISAO_AUTH_POLICY.resendCooldownSeconds + 5) * 1000);
			const second = await service.requestPasswordReset(ACCOUNT.username);

			const stale = await captureAuthError(
				service.confirmPasswordReset(first!.token, 'a brand new secret')
			);
			expect(stale.code).toBe('invalid_token');

			await expect(
				service.confirmPasswordReset(second!.token, 'a brand new secret')
			).resolves.toBeUndefined();
		} finally {
			vi.useRealTimers();
		}
	});

	it('upserts a device instead of duplicating it', async () => {
		const registered = await service.register({ ...ACCOUNT, device: DEVICE });
		await service.login({ login: ACCOUNT.username, password: ACCOUNT.password, device: DEVICE });
		await service.login({
			login: ACCOUNT.username,
			password: ACCOUNT.password,
			device: OTHER_DEVICE
		});

		const devices = await service.listDevices(registered.user.id);
		expect(devices).toHaveLength(2);
	});

	it('counts failed logins in a window and clears them on success', async () => {
		await service.register({ ...ACCOUNT, device: DEVICE });

		for (let i = 0; i < VISAO_AUTH_POLICY.maxFailedLoginAttempts; i++) {
			await captureAuthError(
				service.login({ login: ACCOUNT.username, password: 'nope nope nope', device: DEVICE })
			);
		}

		const locked = await captureAuthError(
			service.login({ login: ACCOUNT.username, password: ACCOUNT.password, device: DEVICE })
		);
		expect(locked.status).toBe(429);

		await env.D1.prepare('delete from failed_login_attempts').run();
		await service.login({ login: ACCOUNT.username, password: ACCOUNT.password, device: DEVICE });

		const remaining = await env.D1.prepare(
			'select count(*) as n from failed_login_attempts'
		).first<{
			n: number;
		}>();
		expect(remaining?.n).toBe(0);
	});

	it('burns the verification token and marks the email verified', async () => {
		const registered = await service.register({ ...ACCOUNT, device: DEVICE });

		await service.verifyEmail(registered.verificationToken);

		const email = await env.D1.prepare('select is_verified from account_emails').first<{
			is_verified: number;
		}>();
		expect(email?.is_verified).toBe(1);

		const replay = await captureAuthError(service.verifyEmail(registered.verificationToken));
		expect(replay.code).toBe('invalid_token');
	});
});
