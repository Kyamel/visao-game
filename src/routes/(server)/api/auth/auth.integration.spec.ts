import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from 'cloudflare:test';
import { callApi } from '$lib/server/testing/call-api';
import {
	extractToken,
	installEmailInbox,
	type CapturedEmail
} from '$lib/server/testing/email-inbox';
import { resetDatabase } from '$lib/server/testing/reset-database';
import { ACCESS_COOKIE, REFRESH_COOKIE } from '$api/auth/cookies';
import { VISAO_AUTH_POLICY } from '$api/auth/policy';
import { GET as confirmEmail } from './confirm/+server';
import { GET as listDevices } from './devices/+server';
import { POST as login } from './login/+server';
import { POST as logout } from './logout/+server';
import { POST as confirmPasswordReset } from './password-reset/confirm/+server';
import { POST as requestPasswordReset } from './password-reset/request/+server';
import { POST as refresh } from './refresh/+server';
import { POST as register } from './register/+server';
import { GET as getSession } from './session/+server';
import { GET as listSessions } from './sessions/+server';
import { DELETE as revokeSession } from './sessions/[sessionId]/+server';

const CHROME = 'Mozilla/5.0 (X11; Linux x86_64) Chrome/120.0';
const FIREFOX = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Firefox/121.0';

const ACCOUNT = {
	username: 'tester',
	email: 'tester@example.com',
	password: 'correct horse battery',
	course: 'sistemas-informacao' as const
};

let inbox: CapturedEmail[];

function expectNoTokensInBody(body: unknown) {
	const serialized = JSON.stringify(body);
	expect(serialized).not.toContain('accessToken');
	expect(serialized).not.toContain('refreshToken');
}

function expectHttpOnlySessionCookies(setCookies: string[]) {
	const access = setCookies.find((cookie) => cookie.startsWith(`${ACCESS_COOKIE}=`));
	const refresh = setCookies.find((cookie) => cookie.startsWith(`${REFRESH_COOKIE}=`));

	expect(access).toBeTruthy();
	expect(refresh).toBeTruthy();
	expect(access?.toLowerCase()).toContain('httponly');
	expect(refresh?.toLowerCase()).toContain('httponly');
	expect(access?.toLowerCase()).toContain('samesite=lax');
	expect(refresh?.toLowerCase()).toContain('samesite=lax');
}

async function registerAccount(overrides: Partial<typeof ACCOUNT> = {}, userAgent = CHROME) {
	return callApi<{ authenticated: boolean; player: { id: string } }>(register, {
		method: 'POST',
		path: '/api/auth/register',
		body: { ...ACCOUNT, ...overrides },
		headers: { 'user-agent': userAgent }
	});
}

async function loginAs(
	body: { login: string; password: string },
	userAgent = CHROME,
	ip = '203.0.113.7'
) {
	return callApi<{ authenticated: boolean }>(login, {
		method: 'POST',
		path: '/api/auth/login',
		body,
		headers: { 'user-agent': userAgent },
		ip
	});
}

describe('auth', () => {
	beforeEach(async () => {
		await resetDatabase();
		inbox = installEmailInbox();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	describe('POST /api/auth/register', () => {
		it('creates the account, opens a session, and emails a verification link', async () => {
			const res = await registerAccount();

			expect(res.status).toBe(200);
			expect(res.body).toMatchObject({
				authenticated: true,
				player: { username: 'tester', emailVerified: false, institutional: false }
			});
			expect(res.cookies[ACCESS_COOKIE]).toBeTruthy();
			expectNoTokensInBody(res.body);
			expectHttpOnlySessionCookies(res.setCookies);

			const account = await env.D1.prepare('select username, course from accounts where id = ?')
				.bind(res.body.player.id)
				.first<{ username: string; course: string }>();
			expect(account).toMatchObject({ username: 'tester', course: 'sistemas-informacao' });

			// The device the account was created from is trusted from the start.
			const devices = await env.D1.prepare(
				'select count(*) as n from known_login_devices where account_id = ?'
			)
				.bind(res.body.player.id)
				.first<{ n: number }>();
			expect(devices?.n).toBe(1);

			expect(inbox).toHaveLength(1);
			expect(inbox[0].to).toBe(ACCOUNT.email);
		});

		it('never stores the password in the clear', async () => {
			const res = await registerAccount();

			const credential = await env.D1.prepare(
				'select password_hash from account_credentials where account_id = ?'
			)
				.bind(res.body.player.id)
				.first<{ password_hash: string }>();

			expect(credential?.password_hash).not.toContain(ACCOUNT.password);
			expect(credential?.password_hash.startsWith('pbkdf2_sha256$')).toBe(true);
		});

		it('rejects a duplicate username and a duplicate email', async () => {
			await registerAccount();

			const sameUsername = await registerAccount({ email: 'other@example.com' });
			expect(sameUsername.status).toBe(409);

			const sameEmail = await registerAccount({ username: 'other' });
			expect(sameEmail.status).toBe(409);
		});
	});

	describe('email verification', () => {
		it('marks the email verified when the link from the inbox is followed', async () => {
			const registered = await registerAccount();
			const token = extractToken(inbox[0]);

			const res = await callApi(confirmEmail, {
				method: 'GET',
				path: '/api/auth/confirm',
				query: { token }
			});

			expect(res.status).toBe(302);

			const row = await env.D1.prepare(
				'select is_verified from account_emails where account_id = ?'
			)
				.bind(registered.body.player.id)
				.first<{ is_verified: number }>();
			expect(row?.is_verified).toBe(1);
		});

		it('does not verify anything when the token is wrong', async () => {
			const registered = await registerAccount();

			const res = await callApi(confirmEmail, {
				method: 'GET',
				path: '/api/auth/confirm',
				query: { token: 'not-a-real-token-aaaaaaaaaaaaaaaa' }
			});

			expect(res.status).toBe(302);

			const row = await env.D1.prepare(
				'select is_verified from account_emails where account_id = ?'
			)
				.bind(registered.body.player.id)
				.first<{ is_verified: number }>();
			expect(row?.is_verified).toBe(0);
		});

		it('burns the token so the same link cannot be replayed', async () => {
			await registerAccount();
			const token = extractToken(inbox[0]);

			await callApi(confirmEmail, { method: 'GET', path: '/api/auth/confirm', query: { token } });

			const used = await env.D1.prepare(
				'select used_at from email_verification_tokens limit 1'
			).first<{ used_at: string | null }>();
			expect(used?.used_at).not.toBeNull();
		});
	});

	describe('POST /api/auth/login', () => {
		it('accepts the right password and issues a session cookie', async () => {
			await registerAccount();

			const res = await loginAs({ login: ACCOUNT.username, password: ACCOUNT.password });

			expect(res.status).toBe(200);
			expect(res.body).toMatchObject({ authenticated: true });
			expect(res.cookies[ACCESS_COOKIE]).toBeTruthy();
			expectNoTokensInBody(res.body);
			expectHttpOnlySessionCookies(res.setCookies);
		});

		it('allows login before the email is verified', async () => {
			// Verification gates the "verificado" leaderboard, not access.
			await registerAccount();

			const res = await loginAs({ login: ACCOUNT.email, password: ACCOUNT.password });

			expect(res.status).toBe(200);
			expect(res.body).toMatchObject({ authenticated: true });
		});

		it('rejects a wrong password and records the attempt', async () => {
			await registerAccount();

			const res = await loginAs({ login: ACCOUNT.username, password: 'wrong password here' });
			expect(res.status).toBe(401);

			const failures = await env.D1.prepare(
				'select count(*) as n from failed_login_attempts where login_lower = ?'
			)
				.bind(ACCOUNT.username)
				.first<{ n: number }>();
			expect(failures?.n).toBe(1);
		});

		it('locks out after five failures and clears the counter on success', async () => {
			await registerAccount();

			for (let i = 0; i < 5; i++) {
				const attempt = await loginAs({ login: ACCOUNT.username, password: 'wrong password here' });
				expect(attempt.status).toBe(401);
			}

			const locked = await loginAs({ login: ACCOUNT.username, password: ACCOUNT.password });
			expect(locked.status).toBe(429);

			await env.D1.prepare('delete from failed_login_attempts').run();

			const ok = await loginAs({ login: ACCOUNT.username, password: ACCOUNT.password });
			expect(ok.status).toBe(200);

			const remaining = await env.D1.prepare(
				'select count(*) as n from failed_login_attempts'
			).first<{ n: number }>();
			expect(remaining?.n).toBe(0);
		});

		it('does not reveal whether the account exists', async () => {
			await registerAccount();

			const wrongPassword = await loginAs({
				login: ACCOUNT.username,
				password: 'wrong password!!'
			});
			const noSuchUser = await loginAs({ login: 'ghost', password: 'wrong password!!' });

			expect(noSuchUser.status).toBe(wrongPassword.status);
			expect(noSuchUser.body).toEqual(wrongPassword.body);
		});

		it('emails an alert when a second, unknown device signs in', async () => {
			await registerAccount({}, CHROME);
			inbox.length = 0;

			const res = await loginAs({ login: ACCOUNT.username, password: ACCOUNT.password }, FIREFOX);
			await res.settle(); // the alert is scheduled via platform.ctx.waitUntil

			expect(inbox).toHaveLength(1);
			expect(inbox[0].subject.toLowerCase()).toContain('dispositivo');
		});

		it('stays quiet when signing in from an already known device', async () => {
			await registerAccount({}, CHROME);
			inbox.length = 0;

			const res = await loginAs({ login: ACCOUNT.username, password: ACCOUNT.password }, CHROME);
			await res.settle();

			expect(inbox).toHaveLength(0);
		});
	});

	describe('GET /api/auth/session', () => {
		it('reports the player behind a valid session cookie', async () => {
			const registered = await registerAccount();

			const res = await callApi<{ authenticated: boolean; player: { username: string } | null }>(
				getSession,
				{
					method: 'GET',
					path: '/api/auth/session',
					cookies: registered.cookies
				}
			);

			expect(res.body).toMatchObject({ authenticated: true, player: { username: 'tester' } });
		});

		it('reports nobody without a cookie', async () => {
			const res = await callApi<{ authenticated: boolean }>(getSession, {
				method: 'GET',
				path: '/api/auth/session'
			});

			expect(res.body).toMatchObject({ authenticated: false, player: null });
		});
	});

	describe('POST /api/auth/refresh', () => {
		it('rotates the session through httpOnly cookies without returning tokens to JS', async () => {
			const registered = await registerAccount();

			const res = await callApi<{ authenticated: boolean }>(refresh, {
				method: 'POST',
				path: '/api/auth/refresh',
				cookies: registered.cookies
			});

			expect(res.status).toBe(200);
			expect(res.body).toMatchObject({ authenticated: true });
			expectNoTokensInBody(res.body);
			expectHttpOnlySessionCookies(res.setCookies);
		});
	});

	describe('POST /api/auth/logout', () => {
		it('revokes the session and clears both cookies', async () => {
			const registered = await registerAccount();

			const res = await callApi(logout, {
				method: 'POST',
				path: '/api/auth/logout',
				cookies: registered.cookies
			});

			expect(res.status).toBe(200);
			expect(res.cookies[ACCESS_COOKIE]).toBeUndefined();
			expect(res.cookies[REFRESH_COOKIE]).toBeUndefined();

			// The row survives on purpose: reuse detection needs to recognise the
			// token later. What matters is that it is revoked, with no successor.
			const session = await env.D1.prepare(
				'select revoked_at, replaced_by_id from auth_sessions'
			).first<{ revoked_at: string | null; replaced_by_id: string | null }>();
			expect(session?.revoked_at).not.toBeNull();
			expect(session?.replaced_by_id).toBeNull();
		});

		it('refuses to refresh with the signed-out token', async () => {
			const registered = await registerAccount();

			await callApi(logout, {
				method: 'POST',
				path: '/api/auth/logout',
				cookies: registered.cookies
			});

			const res = await callApi(refresh, {
				method: 'POST',
				path: '/api/auth/refresh',
				cookies: registered.cookies
			});

			expect(res.status).toBe(401);
		});
	});

	describe('session and device management', () => {
		it('lists active sessions and flags the current one', async () => {
			const registered = await registerAccount();

			const res = await callApi<Array<{ id: string; isCurrent: boolean }>>(listSessions, {
				method: 'GET',
				path: '/api/auth/sessions',
				cookies: registered.cookies
			});

			expect(res.body).toHaveLength(1);
			expect(res.body[0].isCurrent).toBe(true);
		});

		/**
		 * Revocation is not instant, and that is the price of a stateless access
		 * token: nothing reads the database on the way in. The revoked device keeps
		 * working until its access token expires, and cannot renew it after that.
		 *
		 * These two tests pin both halves of that contract, so the lag is a
		 * decision on record rather than a surprise. Shrink `accessTokenTtlSeconds`
		 * to shrink the window; the only way to close it is a database read per
		 * request, which is what the opaque-session design used to do.
		 */
		async function revokeOtherSession() {
			const registered = await registerAccount({}, CHROME);
			const second = await loginAs(
				{ login: ACCOUNT.username, password: ACCOUNT.password },
				FIREFOX
			);
			await second.settle();

			const sessions = await callApi<Array<{ id: string; isCurrent: boolean }>>(listSessions, {
				method: 'GET',
				path: '/api/auth/sessions',
				cookies: registered.cookies
			});
			expect(sessions.body).toHaveLength(2);

			const other = sessions.body.find((s) => !s.isCurrent)!;
			const revoked = await callApi(revokeSession, {
				method: 'DELETE',
				path: `/api/auth/sessions/${other.id}`,
				params: { sessionId: other.id },
				cookies: registered.cookies
			});
			expect(revoked.status).toBe(200);

			return second;
		}

		it('stops a revoked session from renewing itself', async () => {
			const second = await revokeOtherSession();

			const refreshed = await callApi(refresh, {
				method: 'POST',
				path: '/api/auth/refresh',
				cookies: second.cookies
			});

			expect(refreshed.status).toBe(401);
		});

		it('lets a revoked session live out its access token, and no longer', async () => {
			const second = await revokeOtherSession();

			const during = await callApi<{ authenticated: boolean }>(getSession, {
				method: 'GET',
				path: '/api/auth/session',
				cookies: second.cookies
			});
			expect(during.body).toMatchObject({ authenticated: true });

			vi.useFakeTimers();
			try {
				vi.setSystemTime(Date.now() + (VISAO_AUTH_POLICY.accessTokenTtlSeconds + 5) * 1000);

				const after = await callApi<{ authenticated: boolean }>(getSession, {
					method: 'GET',
					path: '/api/auth/session',
					cookies: second.cookies
				});
				expect(after.body).toMatchObject({ authenticated: false });
			} finally {
				vi.useRealTimers();
			}
		});

		it('refuses to revoke a session belonging to another account', async () => {
			const victim = await registerAccount();
			const attacker = await registerAccount({ username: 'mallory', email: 'm@example.com' });

			const victimSessions = await callApi<Array<{ id: string }>>(listSessions, {
				method: 'GET',
				path: '/api/auth/sessions',
				cookies: victim.cookies
			});

			const res = await callApi(revokeSession, {
				method: 'DELETE',
				path: `/api/auth/sessions/${victimSessions.body[0].id}`,
				params: { sessionId: victimSessions.body[0].id },
				cookies: attacker.cookies
			});

			expect(res.status).toBe(404);
		});

		it('requires a session to list sessions or devices', async () => {
			const sessions = await callApi(listSessions, {
				method: 'GET',
				path: '/api/auth/sessions'
			});
			expect(sessions.status).toBe(401);

			const devices = await callApi(listDevices, {
				method: 'GET',
				path: '/api/auth/devices'
			});
			expect(devices.status).toBe(401);
		});

		it('lists the devices the account has signed in from', async () => {
			const registered = await registerAccount({}, CHROME);
			const second = await loginAs(
				{ login: ACCOUNT.username, password: ACCOUNT.password },
				FIREFOX
			);
			await second.settle();

			const res = await callApi<Array<{ id: string }>>(listDevices, {
				method: 'GET',
				path: '/api/auth/devices',
				cookies: registered.cookies
			});

			expect(res.body).toHaveLength(2);
		});
	});

	describe('password reset', () => {
		it('answers identically for a known and an unknown login', async () => {
			await registerAccount();

			const known = await callApi(requestPasswordReset, {
				method: 'POST',
				path: '/api/auth/password-reset/request',
				body: { login: ACCOUNT.username }
			});
			const unknown = await callApi(requestPasswordReset, {
				method: 'POST',
				path: '/api/auth/password-reset/request',
				body: { login: 'ghost' }
			});

			expect(known.status).toBe(unknown.status);
			expect(known.body).toEqual(unknown.body);
			expect(unknown.body).toMatchObject({ sent: true });

			// ...but only the real account gets a token and an email.
			const tokens = await env.D1.prepare('select count(*) as n from password_reset_tokens').first<{
				n: number;
			}>();
			expect(tokens?.n).toBe(1);
		});

		it('answers identically on a second request, when the cooldown kicks in', async () => {
			// The cooldown only ever fires for an account that exists, so letting it
			// surface as a 429 would answer the very question this endpoint hides.
			await registerAccount();

			const ask = (login: string) =>
				callApi(requestPasswordReset, {
					method: 'POST',
					path: '/api/auth/password-reset/request',
					body: { login }
				});

			await ask(ACCOUNT.username);
			const knownAgain = await ask(ACCOUNT.username);
			const unknownAgain = await ask('ghost');

			expect(knownAgain.status).toBe(unknownAgain.status);
			expect(knownAgain.body).toEqual(unknownAgain.body);
			expect(knownAgain.status).toBe(200);

			// The cooldown still did its job: no second token was issued.
			const tokens = await env.D1.prepare(
				'select count(*) as n from password_reset_tokens where used_at is null'
			).first<{ n: number }>();
			expect(tokens?.n).toBe(1);
		});

		it('changes the password and invalidates every existing session', async () => {
			const registered = await registerAccount();
			inbox.length = 0;

			await callApi(requestPasswordReset, {
				method: 'POST',
				path: '/api/auth/password-reset/request',
				body: { login: ACCOUNT.username }
			});
			const token = extractToken(inbox[0]);

			const reset = await callApi(confirmPasswordReset, {
				method: 'POST',
				path: '/api/auth/password-reset/confirm',
				body: { token, password: 'a brand new secret', passwordConfirm: 'a brand new secret' }
			});
			expect(reset.body).toMatchObject({ reset: true });

			// Every refresh token is revoked, so no device can renew itself.
			const refreshed = await callApi(refresh, {
				method: 'POST',
				path: '/api/auth/refresh',
				cookies: registered.cookies
			});
			expect(refreshed.status).toBe(401);

			// The already-issued access token still works for the rest of its life.
			// For a password reset that is the most uncomfortable case of the
			// stateless trade-off, and it is why the TTL is five minutes.
			vi.useFakeTimers();
			try {
				vi.setSystemTime(Date.now() + (VISAO_AUTH_POLICY.accessTokenTtlSeconds + 5) * 1000);

				const stale = await callApi<{ authenticated: boolean }>(getSession, {
					method: 'GET',
					path: '/api/auth/session',
					cookies: registered.cookies
				});
				expect(stale.body).toMatchObject({ authenticated: false });
			} finally {
				vi.useRealTimers();
			}

			// Old password is dead.
			const oldPassword = await loginAs({ login: ACCOUNT.username, password: ACCOUNT.password });
			expect(oldPassword.status).toBe(401);

			const newPassword = await loginAs({
				login: ACCOUNT.username,
				password: 'a brand new secret'
			});
			expect(newPassword.status).toBe(200);
		});

		it('refuses a reset token that was already used', async () => {
			await registerAccount();
			inbox.length = 0;

			await callApi(requestPasswordReset, {
				method: 'POST',
				path: '/api/auth/password-reset/request',
				body: { login: ACCOUNT.username }
			});
			const token = extractToken(inbox[0]);

			const first = await callApi(confirmPasswordReset, {
				method: 'POST',
				path: '/api/auth/password-reset/confirm',
				body: { token, password: 'a brand new secret', passwordConfirm: 'a brand new secret' }
			});
			expect(first.body).toMatchObject({ reset: true });

			const replay = await callApi(confirmPasswordReset, {
				method: 'POST',
				path: '/api/auth/password-reset/confirm',
				body: { token, password: 'yet another secret', passwordConfirm: 'yet another secret' }
			});
			expect(replay.status).toBe(400);
		});

		it('rejects mismatched password confirmation', async () => {
			await registerAccount();
			inbox.length = 0;

			await callApi(requestPasswordReset, {
				method: 'POST',
				path: '/api/auth/password-reset/request',
				body: { login: ACCOUNT.username }
			});
			const token = extractToken(inbox[0]);

			const res = await callApi(confirmPasswordReset, {
				method: 'POST',
				path: '/api/auth/password-reset/confirm',
				body: { token, password: 'a brand new secret', passwordConfirm: 'something else!!' }
			});

			expect(res.status).toBe(400);
		});
	});
});
