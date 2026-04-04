import { dev } from '$app/environment';
import type { Cookies } from '@sveltejs/kit';

const AUTH_SESSION_COOKIE = 'vj_auth_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;

function toBase64Url(buffer: ArrayBuffer): string {
	return Buffer.from(buffer).toString('base64url');
}

export async function hashOpaqueToken(token: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
	return toBase64Url(digest);
}

export function generateOpaqueToken(bytes = 32): string {
	return toBase64Url(crypto.getRandomValues(new Uint8Array(bytes)).buffer);
}

export function createSessionExpiryDate(): Date {
	return new Date(Date.now() + SESSION_TTL_MS);
}

export function readAuthSessionToken(cookies: Cookies): string | null {
	return cookies.get(AUTH_SESSION_COOKIE) ?? null;
}

export function writeAuthSessionCookie(cookies: Cookies, token: string, expiresAt: Date): void {
	cookies.set(AUTH_SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev,
		expires: expiresAt
	});
}

export function clearAuthSessionCookie(cookies: Cookies): void {
	cookies.delete(AUTH_SESSION_COOKIE, { path: '/' });
}
