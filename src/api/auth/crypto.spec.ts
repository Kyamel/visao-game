import { describe, expect, it } from 'vitest';
import {
	hashPassword as legacyHashPassword,
	verifyPassword as legacyVerifyPassword
} from '$lib/server/auth/password';
import { generateOpaqueToken, hashPassword, sha256Base64Url, verifyPassword } from './crypto';

const PASSWORD = 'correct horse battery staple';

describe('auth crypto', () => {
	it('reads password hashes written by the implementation it replaces', async () => {
		// If this ever fails, every existing account is locked out.
		const legacyHash = await legacyHashPassword(PASSWORD);

		expect(await verifyPassword(PASSWORD, legacyHash)).toBe(true);
		expect(await verifyPassword('wrong password!!', legacyHash)).toBe(false);
	});

	it('writes password hashes the old implementation still accepts', async () => {
		const hash = await hashPassword(PASSWORD);

		expect(await legacyVerifyPassword(PASSWORD, hash)).toBe(true);
		expect(await legacyVerifyPassword('wrong password!!', hash)).toBe(false);
	});

	it('salts, so the same password never hashes twice the same way', async () => {
		const [a, b] = await Promise.all([hashPassword(PASSWORD), hashPassword(PASSWORD)]);

		expect(a).not.toBe(b);
		expect(await verifyPassword(PASSWORD, a)).toBe(true);
		expect(await verifyPassword(PASSWORD, b)).toBe(true);
	});

	it('rejects a malformed hash instead of throwing', async () => {
		expect(await verifyPassword(PASSWORD, 'garbage')).toBe(false);
		expect(await verifyPassword(PASSWORD, 'bcrypt$1$a$b')).toBe(false);
		expect(await verifyPassword(PASSWORD, 'pbkdf2_sha256$0$a$b')).toBe(false);
	});

	it('hashes opaque tokens the same way the existing session code does', async () => {
		// Verification and password-reset tokens already in flight must keep working.
		const { hashOpaqueToken } = await import('$lib/server/auth/session');
		const token = generateOpaqueToken();

		expect(await sha256Base64Url(token)).toBe(await hashOpaqueToken(token));
	});

	it('generates url-safe tokens with no padding', async () => {
		const token = generateOpaqueToken();

		expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
		expect(token.length).toBeGreaterThanOrEqual(43);
	});
});
