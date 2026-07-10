/**
 * auth module — stateless access tokens (HS256, Web Crypto only).
 *
 * Hand-rolled rather than pulled from a framework, because the module should not
 * drag a web framework in for two functions. Only HS256 is ever accepted: the
 * header's `alg` is compared against a constant instead of being trusted, which
 * is what closes the classic `alg: none` and algorithm-confusion attacks.
 */

import { constantTimeEqual, fromBase64Url, toBase64Url } from './crypto';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const ALGORITHM = 'HS256';
const HEADER = toBase64Url(encoder.encode(JSON.stringify({ alg: ALGORITHM, typ: 'JWT' })));

export type AccessTokenClaims = {
	/** Account id. */
	sub: string;
	/** Session id, i.e. the refresh-token row this access token was minted from. */
	sid: string;
};

type Payload = AccessTokenClaims & { iat: number; exp: number };

async function hmacKey(secret: string): Promise<CryptoKey> {
	return crypto.subtle.importKey(
		'raw',
		encoder.encode(secret) as BufferSource,
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign']
	);
}

async function signature(secret: string, data: string): Promise<Uint8Array> {
	const key = await hmacKey(secret);
	return new Uint8Array(
		await crypto.subtle.sign('HMAC', key, encoder.encode(data) as BufferSource)
	);
}

export async function signAccessToken(
	secret: string,
	claims: AccessTokenClaims,
	ttlSeconds: number
): Promise<string> {
	const now = Math.floor(Date.now() / 1000);
	const payload: Payload = { ...claims, iat: now, exp: now + ttlSeconds };

	const body = `${HEADER}.${toBase64Url(encoder.encode(JSON.stringify(payload)))}`;
	return `${body}.${toBase64Url(await signature(secret, body))}`;
}

/** Claims of a valid, unexpired token, or null. Never throws. */
export async function verifyAccessToken(
	secret: string,
	token: string
): Promise<AccessTokenClaims | null> {
	try {
		const parts = token.split('.');
		if (parts.length !== 3) return null;

		const [header, payload, provided] = parts;

		// Verify before parsing anything the caller controls.
		const expected = await signature(secret, `${header}.${payload}`);
		if (!constantTimeEqual(fromBase64Url(provided), expected)) return null;

		const decodedHeader = JSON.parse(decoder.decode(fromBase64Url(header))) as { alg?: unknown };
		if (decodedHeader.alg !== ALGORITHM) return null;

		const claims = JSON.parse(decoder.decode(fromBase64Url(payload))) as Partial<Payload>;
		if (typeof claims.sub !== 'string' || typeof claims.sid !== 'string') return null;
		if (typeof claims.exp !== 'number' || claims.exp * 1000 <= Date.now()) return null;

		return { sub: claims.sub, sid: claims.sid };
	} catch {
		return null;
	}
}
