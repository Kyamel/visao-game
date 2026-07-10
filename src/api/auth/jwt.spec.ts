import { describe, expect, it, vi } from 'vitest';
import { toBase64Url } from './crypto';
import { signAccessToken, verifyAccessToken } from './jwt';

const SECRET = 'a-test-secret-that-is-long-enough';
const CLAIMS = { sub: 'user-1', sid: 'session-1' };

const encode = (value: object) => toBase64Url(new TextEncoder().encode(JSON.stringify(value)));

describe('access tokens', () => {
	it('round-trips the claims', async () => {
		const token = await signAccessToken(SECRET, CLAIMS, 300);
		expect(await verifyAccessToken(SECRET, token)).toEqual(CLAIMS);
	});

	it('rejects a token signed with another secret', async () => {
		const token = await signAccessToken('a-different-secret-entirely', CLAIMS, 300);
		expect(await verifyAccessToken(SECRET, token)).toBeNull();
	});

	it('rejects a tampered payload', async () => {
		const token = await signAccessToken(SECRET, CLAIMS, 300);
		const [header, , mac] = token.split('.');
		const forged = `${header}.${encode({ ...CLAIMS, sub: 'someone-else', iat: 1, exp: 9e9 })}.${mac}`;

		expect(await verifyAccessToken(SECRET, forged)).toBeNull();
	});

	it('rejects `alg: none`, signature stripped', async () => {
		// The classic attack: swap the algorithm and drop the MAC.
		const forged = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ ...CLAIMS, exp: 9e9 })}.`;
		expect(await verifyAccessToken(SECRET, forged)).toBeNull();
	});

	it('rejects an unsigned token whose header claims HS256', async () => {
		const forged = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ ...CLAIMS, exp: 9e9 })}.`;
		expect(await verifyAccessToken(SECRET, forged)).toBeNull();
	});

	it('rejects an expired token', async () => {
		vi.useFakeTimers();
		try {
			const token = await signAccessToken(SECRET, CLAIMS, 300);
			vi.setSystemTime(Date.now() + 301_000);
			expect(await verifyAccessToken(SECRET, token)).toBeNull();
		} finally {
			vi.useRealTimers();
		}
	});

	it('accepts a token one second before it expires', async () => {
		vi.useFakeTimers();
		try {
			const token = await signAccessToken(SECRET, CLAIMS, 300);
			vi.setSystemTime(Date.now() + 299_000);
			expect(await verifyAccessToken(SECRET, token)).toEqual(CLAIMS);
		} finally {
			vi.useRealTimers();
		}
	});

	it('rejects a token without an expiry', async () => {
		const header = encode({ alg: 'HS256', typ: 'JWT' });
		const payload = encode(CLAIMS);
		// Sign it properly, so only the missing `exp` can reject it.
		const key = await crypto.subtle.importKey(
			'raw',
			new TextEncoder().encode(SECRET),
			{ name: 'HMAC', hash: 'SHA-256' },
			false,
			['sign']
		);
		const mac = new Uint8Array(
			await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${header}.${payload}`))
		);

		expect(await verifyAccessToken(SECRET, `${header}.${payload}.${toBase64Url(mac)}`)).toBeNull();
	});

	it('rejects garbage instead of throwing', async () => {
		for (const token of ['', 'x', 'a.b', 'a.b.c.d', '...']) {
			expect(await verifyAccessToken(SECRET, token)).toBeNull();
		}
	});
});
