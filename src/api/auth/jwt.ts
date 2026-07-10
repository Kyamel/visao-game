/** auth module — stateless access tokens (HS256 via hono/jwt). */
import { sign, verify } from 'hono/jwt';

export type AccessTokenClaims = {
	/** Account id. */
	sub: string;
	/** Session id, i.e. the refresh-token row this access token was minted from. */
	sid: string;
};

export async function signAccessToken(
	secret: string,
	claims: AccessTokenClaims,
	ttlSeconds: number
): Promise<string> {
	const now = Math.floor(Date.now() / 1000);
	return sign({ ...claims, iat: now, exp: now + ttlSeconds }, secret);
}

/** Claims of a valid, unexpired token, or null. Never throws. */
export async function verifyAccessToken(
	secret: string,
	token: string
): Promise<AccessTokenClaims | null> {
	try {
		const payload = await verify(token, secret, 'HS256');
		if (typeof payload.sub !== 'string' || typeof payload.sid !== 'string') return null;
		return { sub: payload.sub, sid: payload.sid };
	} catch {
		return null;
	}
}
