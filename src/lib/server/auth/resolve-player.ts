import { dev } from '$app/environment';
import type { Cookies } from '@sveltejs/kit';
import { ACCESS_COOKIE, REFRESH_COOKIE, authCookies, clearedAuthCookies } from '$api/auth/cookies';
import { VISAO_AUTH_POLICY } from '$api/auth/policy';
import { createAuthService, type AuthService } from '$api/auth/service';
import type { Db } from '$lib/server/db/client';
import { createD1AuthStore, type VisaoAuthUser, type VisaoProfile } from './d1-auth-store';
import { writeCookies } from './request-context';
import type { CurrentPlayer } from './current-player';

export function createAuthServiceFor(db: Db, jwtSecret: string): AuthService<VisaoProfile> {
	return createAuthService<VisaoProfile>({
		store: createD1AuthStore(db),
		policy: VISAO_AUTH_POLICY,
		jwtSecret
	});
}

export function toCurrentPlayer(user: VisaoAuthUser): CurrentPlayer {
	return {
		id: user.id,
		username: user.username,
		course: user.profile.course,
		email: user.email,
		emailVerified: user.emailVerified,
		institutional: user.profile.institutional
	};
}

/**
 * Resolves the signed-in account for a server-rendered request.
 *
 * The access token is stateless, so the happy path costs one query — loading the
 * profile — not a session lookup. When it has expired, a page load rotates the
 * refresh token in place, because the browser never gets a chance to.
 *
 * `allowRefresh` is false for `/api` requests: those answer 401 and let the
 * client call `/api/auth/refresh`, so one expired token never rotates twice.
 */
export async function resolvePlayer(
	auth: AuthService<VisaoProfile>,
	cookies: Cookies,
	options: { allowRefresh: boolean }
): Promise<{ player: CurrentPlayer; sessionId: string } | null> {
	const accessToken = cookies.get(ACCESS_COOKIE);
	if (accessToken) {
		const claims = await auth.authenticate(accessToken);
		if (claims) {
			const user = await auth.loadUser(claims.sub);
			if (user) return { player: toCurrentPlayer(user), sessionId: claims.sid };
		}
	}

	const refreshToken = cookies.get(REFRESH_COOKIE);
	if (!refreshToken) {
		if (accessToken) writeCookies(cookies, clearedAuthCookies({ secure: !dev }));
		return null;
	}

	if (!options.allowRefresh) return null;

	try {
		const { user, tokens } = await auth.refresh(refreshToken);
		writeCookies(
			cookies,
			authCookies(tokens, {
				secure: !dev,
				refreshTtlSeconds: VISAO_AUTH_POLICY.refreshTokenTtlSeconds
			})
		);

		const claims = await auth.authenticate(tokens.accessToken);
		return claims ? { player: toCurrentPlayer(user), sessionId: claims.sid } : null;
	} catch {
		writeCookies(cookies, clearedAuthCookies({ secure: !dev }));
		return null;
	}
}
