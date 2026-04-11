// Cloudflare Workers limita PBKDF2 a no máximo 100.000 iterações
const PBKDF2_ITERATIONS = 100_000;
const PBKDF2_HASH = 'SHA-256';
const KEY_LENGTH = 32;

function toBase64Url(buffer: ArrayBuffer): string {
	return Buffer.from(buffer).toString('base64url');
}

function fromBase64Url(value: string): Uint8Array {
	return new Uint8Array(Buffer.from(value, 'base64url'));
}

async function deriveBits(
	password: string,
	salt: Uint8Array,
	iterations: number
): Promise<ArrayBuffer> {
	const key = await crypto.subtle.importKey(
		'raw',
		new TextEncoder().encode(password),
		{ name: 'PBKDF2' },
		false,
		['deriveBits']
	);

	return crypto.subtle.deriveBits(
		{
			name: 'PBKDF2',
			hash: PBKDF2_HASH,
			iterations,
			salt: Uint8Array.from(salt)
		},
		key,
		KEY_LENGTH * 8
	);
}

export async function hashPassword(password: string): Promise<string> {
	const salt = crypto.getRandomValues(new Uint8Array(16));
	const hash = await deriveBits(password, salt, PBKDF2_ITERATIONS);
	return [
		'pbkdf2_sha256',
		String(PBKDF2_ITERATIONS),
		toBase64Url(salt.buffer),
		toBase64Url(hash)
	].join('$');
}

export async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
	const [algorithm, iterationsValue, saltB64, hashB64] = encodedHash.split('$');
	if (algorithm !== 'pbkdf2_sha256' || !iterationsValue || !saltB64 || !hashB64) return false;

	const iterations = Number.parseInt(iterationsValue, 10);
	if (!Number.isFinite(iterations) || iterations <= 0) return false;

	const salt = fromBase64Url(saltB64);
	const expectedHash = fromBase64Url(hashB64);
	const computedHash = new Uint8Array(await deriveBits(password, salt, iterations));

	if (expectedHash.byteLength !== computedHash.byteLength) return false;

	let diff = 0;
	for (let i = 0; i < expectedHash.byteLength; i++) {
		diff |= expectedHash[i] ^ computedHash[i];
	}

	return diff === 0;
}
