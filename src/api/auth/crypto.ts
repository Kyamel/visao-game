/**
 * auth module — Web Crypto primitives. No dependencies, no Node builtins.
 *
 * The password encoding is `pbkdf2_sha256$<iterations>$<salt>$<hash>` with
 * base64url parts. That is the format already stored in this project's
 * `account_credentials`, and changing it would lock every existing user out.
 */

const encoder = new TextEncoder();

/** Cloudflare Workers cap PBKDF2 at 100k iterations. */
export const PBKDF2_ITERATIONS = 100_000;
const KEY_LENGTH_BYTES = 32;
const SCHEME = 'pbkdf2_sha256';

export function toBase64Url(bytes: Uint8Array): string {
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(value: string): Uint8Array {
	const padded = value.replace(/-/g, '+').replace(/_/g, '/');
	const binary = atob(padded.padEnd(Math.ceil(padded.length / 4) * 4, '='));
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
	return bytes;
}

async function deriveBits(
	password: string,
	salt: Uint8Array,
	iterations: number
): Promise<Uint8Array> {
	const key = await crypto.subtle.importKey(
		'raw',
		encoder.encode(password) as BufferSource,
		{ name: 'PBKDF2' },
		false,
		['deriveBits']
	);

	const bits = await crypto.subtle.deriveBits(
		{ name: 'PBKDF2', hash: 'SHA-256', iterations, salt: salt as BufferSource },
		key,
		KEY_LENGTH_BYTES * 8
	);

	return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
	const salt = crypto.getRandomValues(new Uint8Array(16));
	const hash = await deriveBits(password, salt, PBKDF2_ITERATIONS);
	return [SCHEME, String(PBKDF2_ITERATIONS), toBase64Url(salt), toBase64Url(hash)].join('$');
}

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
	return diff === 0;
}

export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
	const [scheme, iterationsRaw, saltRaw, hashRaw] = encoded.split('$');
	if (scheme !== SCHEME || !iterationsRaw || !saltRaw || !hashRaw) return false;

	const iterations = Number.parseInt(iterationsRaw, 10);
	if (!Number.isFinite(iterations) || iterations <= 0) return false;

	const expected = fromBase64Url(hashRaw);
	const actual = await deriveBits(password, fromBase64Url(saltRaw), iterations);
	return constantTimeEqual(actual, expected);
}

/** Opaque tokens are stored hashed, so this is the only place they exist in the clear. */
export async function sha256Base64Url(value: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
	return toBase64Url(new Uint8Array(digest));
}

export function generateOpaqueToken(bytes = 32): string {
	return toBase64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}
