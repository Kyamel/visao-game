import { dev } from '$app/environment';
import { error, type Cookies, type RequestEvent } from '@sveltejs/kit';
import type { CookieSpec } from '$api/auth/cookies';
import { ACCESS_COOKIE, authCookies, clearedAuthCookies } from '$api/auth/cookies';
import { VISAO_AUTH_POLICY } from '$api/auth/policy';
import type { AuthService, AuthTokens, DeviceContext } from '$api/auth/service';
import { hashIp } from '$lib/server/antiabuse/fingerprint';
import { getPlatformEnv } from '$lib/server/env';
import { createAuthServiceFor } from './resolve-player';
import { describeDevice, hashDeviceFingerprint } from './login-device';
import type { VisaoAuthUser, VisaoProfile } from './d1-auth-store';

/** The auth module describes cookies; this writes them the SvelteKit way. */
export function writeCookies(cookies: Cookies, specs: CookieSpec[]): void {
	for (const cookie of specs) {
		if (cookie.maxAge <= 0) {
			cookies.delete(cookie.name, { path: cookie.path });
			continue;
		}

		cookies.set(cookie.name, cookie.value, {
			path: cookie.path,
			httpOnly: cookie.httpOnly,
			sameSite: cookie.sameSite,
			secure: cookie.secure,
			maxAge: cookie.maxAge
		});
	}
}

export function setAuthCookies(event: RequestEvent, tokens: AuthTokens): void {
	writeCookies(
		event.cookies,
		authCookies(tokens, {
			secure: !dev,
			refreshTtlSeconds: VISAO_AUTH_POLICY.refreshTokenTtlSeconds
		})
	);
}

export function clearAuthCookies(event: RequestEvent): void {
	writeCookies(event.cookies, clearedAuthCookies({ secure: !dev }));
}

export async function deviceContextFor(event: RequestEvent): Promise<DeviceContext> {
	const userAgent = event.request.headers.get('user-agent') ?? undefined;
	return {
		deviceHash: await hashDeviceFingerprint(userAgent),
		deviceLabel: describeDevice(userAgent),
		userAgent: userAgent ?? null,
		ipHash: await hashIp(event.getClientAddress())
	};
}

/** The auth service and the bindings, built once per request. */
export async function authFor(event: RequestEvent): Promise<{
	auth: AuthService<VisaoProfile>;
	env: App.Platform['env'];
}> {
	const env = await getPlatformEnv(event.platform);
	if (!env.JWT_SECRET) throw error(500, 'JWT_SECRET is not configured.');

	return { auth: createAuthServiceFor(event.locals.db, env.JWT_SECRET), env };
}

/**
 * The signed-in account, from the access token alone — no session lookup.
 *
 * `locals.player` is deliberately not used: it is resolved by `hooks.server.ts`
 * for pages, and an endpoint that needs the session id has to read the token
 * anyway.
 */
export async function requirePlayer(
	event: RequestEvent,
	auth: AuthService<VisaoProfile>
): Promise<{ user: VisaoAuthUser; sessionId: string }> {
	const accessToken = event.cookies.get(ACCESS_COOKIE);
	const claims = accessToken ? await auth.authenticate(accessToken) : null;
	if (!claims) throw error(401, 'Login necessario.');

	const user = await auth.loadUser(claims.sub);
	if (!user) throw error(401, 'Login necessario.');

	return { user, sessionId: claims.sid };
}
