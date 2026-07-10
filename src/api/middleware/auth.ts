import type { MiddlewareHandler } from 'hono';
import { accessCookie, clearedCookies, readAuthCookies, refreshCookie } from '$api/auth/cookies';
import { AuthError } from '$api/auth/errors';
import type { AuthTokens } from '$api/auth/service';
import { VISAO_AUTH_POLICY } from '$api/auth/policy';
import { createAuthService } from '$api/auth/service';
import type { ApiEnv } from '$api/context';
import { describeDevice, hashDeviceFingerprint } from '$lib/server/auth/login-device';
import { createD1AuthStore, type VisaoProfile } from '$lib/server/auth/d1-auth-store';
import { hashIp } from '$lib/server/antiabuse/fingerprint';
import type { Context } from 'hono';

/** Builds the auth service for this request and hangs it on the context. */
export const authService: MiddlewareHandler<ApiEnv> = async (c, next) => {
	const secret = c.env.env.JWT_SECRET;
	if (!secret) throw new Error('JWT_SECRET is not configured.');

	c.set(
		'auth',
		createAuthService<VisaoProfile>({
			store: createD1AuthStore(c.var.db),
			policy: VISAO_AUTH_POLICY,
			jwtSecret: secret
		})
	);

	await next();
};

export function readTokens(c: Context<ApiEnv>) {
	return readAuthCookies(c.req.header('cookie'));
}

export async function deviceContext(c: Context<ApiEnv>) {
	const userAgent = c.req.header('user-agent');
	return {
		deviceHash: await hashDeviceFingerprint(userAgent),
		deviceLabel: describeDevice(userAgent),
		userAgent: userAgent ?? null,
		ipHash: await hashIp(c.env.clientIp)
	};
}

function cookieOptions(c: Context<ApiEnv>) {
	return { secure: new URL(c.req.url).protocol === 'https:' };
}

export function applyAuthCookies(c: Context<ApiEnv>, tokens: AuthTokens): void {
	const options = cookieOptions(c);
	c.header('set-cookie', accessCookie(tokens.accessToken, tokens.expiresIn, options), {
		append: true
	});
	c.header(
		'set-cookie',
		refreshCookie(tokens.refreshToken, VISAO_AUTH_POLICY.refreshTokenTtlSeconds, options),
		{ append: true }
	);
}

export function clearAuthCookies(c: Context<ApiEnv>): void {
	for (const cookie of clearedCookies(cookieOptions(c))) {
		c.header('set-cookie', cookie, { append: true });
	}
}

/** The signed-in account, from the access token alone. Throws 401 otherwise. */
export async function requirePlayer(c: Context<ApiEnv>) {
	const { accessToken } = readTokens(c);
	const claims = accessToken ? await c.var.auth.authenticate(accessToken) : null;
	if (!claims) throw new AuthError(401, 'Login necessario.', 'unauthenticated');

	const user = await c.var.auth.loadUser(claims.sub);
	if (!user) throw new AuthError(401, 'Login necessario.', 'unauthenticated');

	return { user, claims };
}
