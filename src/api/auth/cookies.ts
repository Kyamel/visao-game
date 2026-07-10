/**
 * auth module — httpOnly cookie transport.
 *
 * Framework-agnostic: `readAuthCookies` takes a Cookie header, and the writers
 * return `Set-Cookie` strings. Hono and SvelteKit both speak that.
 */

export const ACCESS_COOKIE = 'vj_access';
export const REFRESH_COOKIE = 'vj_refresh';

export type CookieOptions = {
	secure: boolean;
	/**
	 * Both cookies live at `/`.
	 *
	 * Scoping the refresh cookie to `/api/auth` (as the upstream module does)
	 * only works when a client-side app drives the refresh. A server-rendered
	 * page load has to be able to rotate the token itself, and that request goes
	 * to an ordinary page path.
	 */
	path?: string;
};

function serialize(
	name: string,
	value: string,
	maxAgeSeconds: number,
	{ secure, path = '/' }: CookieOptions
): string {
	const parts = [
		`${name}=${value}`,
		`Path=${path}`,
		`Max-Age=${maxAgeSeconds}`,
		'HttpOnly',
		'SameSite=Lax'
	];
	if (secure) parts.push('Secure');
	return parts.join('; ');
}

export function accessCookie(token: string, ttlSeconds: number, options: CookieOptions): string {
	return serialize(ACCESS_COOKIE, token, ttlSeconds, options);
}

export function refreshCookie(token: string, ttlSeconds: number, options: CookieOptions): string {
	return serialize(REFRESH_COOKIE, token, ttlSeconds, options);
}

export function clearedCookies(options: CookieOptions): string[] {
	return [serialize(ACCESS_COOKIE, '', 0, options), serialize(REFRESH_COOKIE, '', 0, options)];
}

export function parseCookieHeader(header: string | null | undefined): Record<string, string> {
	if (!header) return {};
	const jar: Record<string, string> = {};
	for (const pair of header.split(';')) {
		const separator = pair.indexOf('=');
		if (separator < 0) continue;
		jar[pair.slice(0, separator).trim()] = pair.slice(separator + 1).trim();
	}
	return jar;
}

export function readAuthCookies(cookieHeader: string | null | undefined): {
	accessToken: string | null;
	refreshToken: string | null;
} {
	const jar = parseCookieHeader(cookieHeader);
	return {
		accessToken: jar[ACCESS_COOKIE] ?? null,
		refreshToken: jar[REFRESH_COOKIE] ?? null
	};
}
