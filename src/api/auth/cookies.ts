/**
 * auth module — cookie transport, described rather than serialized.
 *
 * The module says *what* the cookies are; the host writes them however its
 * framework prefers. Handing back a `Set-Cookie` string instead would force
 * anyone on SvelteKit (or Express, or Fastify) to parse it back apart.
 */

import type { AuthTokens } from './service';

export const ACCESS_COOKIE = 'vj_access';
export const REFRESH_COOKIE = 'vj_refresh';

export type CookieSpec = {
	name: string;
	value: string;
	maxAge: number;
	path: string;
	httpOnly: true;
	sameSite: 'lax';
	secure: boolean;
};

function spec(name: string, value: string, maxAge: number, secure: boolean): CookieSpec {
	return {
		name,
		value,
		maxAge,
		/**
		 * Both cookies live at `/`.
		 *
		 * Scoping the refresh cookie to `/api/auth` only works when a client-side
		 * app drives the refresh. A server-rendered page load has to rotate the
		 * token itself, and that request goes to an ordinary page path.
		 */
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure
	};
}

export function authCookies(
	tokens: AuthTokens,
	options: { secure: boolean; refreshTtlSeconds: number }
): CookieSpec[] {
	return [
		spec(ACCESS_COOKIE, tokens.accessToken, tokens.expiresIn, options.secure),
		spec(REFRESH_COOKIE, tokens.refreshToken, options.refreshTtlSeconds, options.secure)
	];
}

export function clearedAuthCookies(options: { secure: boolean }): CookieSpec[] {
	return [spec(ACCESS_COOKIE, '', 0, options.secure), spec(REFRESH_COOKIE, '', 0, options.secure)];
}
