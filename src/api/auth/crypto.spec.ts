import { describe, expect, it } from 'vitest';
import { generateOpaqueToken, hashPassword, sha256Base64Url, verifyPassword } from './crypto';

const PASSWORD = 'correct horse battery staple';

/**
 * Golden values produced by the pre-migration auth code (the opaque-session
 * `password.ts` / `session.ts`, since deleted). Accounts and in-flight links
 * created before the migration carry hashes of exactly this shape, so the new
 * crypto must keep reading them. Pinning literals — rather than importing the
 * old code — makes the guarantee permanent and lets the legacy modules go.
 */
const LEGACY_PASSWORD_HASH =
	'pbkdf2_sha256$100000$irDblJwJtX6B57vFZRTTQQ$NKRb01TWwoaqutVJKeGVWCEjnLZa6tPfNQ99ICLFnTU';
const LEGACY_OPAQUE_TOKEN = 'a-known-opaque-token-value-123456';
const LEGACY_OPAQUE_TOKEN_HASH = 'uz17el0hSvtxRlkIp-JazGlsja6USYfvIdFlDqyfzcA';

describe('auth crypto', () => {
	it('still verifies a password hashed by the code it replaced', async () => {
		// If this ever fails, every account created before the migration is locked out.
		expect(await verifyPassword(PASSWORD, LEGACY_PASSWORD_HASH)).toBe(true);
		expect(await verifyPassword('wrong password!!', LEGACY_PASSWORD_HASH)).toBe(false);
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

	it('hashes opaque tokens the same way the old session code did', async () => {
		// Verification and password-reset links issued before the migration hash to
		// exactly this, and must keep resolving.
		expect(await sha256Base64Url(LEGACY_OPAQUE_TOKEN)).toBe(LEGACY_OPAQUE_TOKEN_HASH);
	});

	it('generates url-safe tokens with no padding', async () => {
		const token = generateOpaqueToken();

		expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
		expect(token.length).toBeGreaterThanOrEqual(43);
	});
});
