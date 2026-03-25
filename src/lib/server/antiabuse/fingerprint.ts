async function sha256hex(input: string): Promise<string> {
	const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
	return Array.from(new Uint8Array(buf))
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');
}

export const hashIp = (ip: string) => sha256hex(ip);
export const hashToken = (token: string) => sha256hex(token);

/** Gera um seed de 32 bits em hex para o RNG Mulberry32 */
export function generateSeed(): string {
	return crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0');
}
