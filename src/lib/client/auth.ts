import type { AuthSessionResponse } from '$lib/types';
import { client } from './client';

/**
 * Answers 200 with `authenticated: false` rather than 401, so it never triggers
 * a token renewal in normal unauthenticated flows. `hooks.server.ts` rotates an expired
 * token while rendering the page, so the cookies are already fresh here.
 */
export async function fetchAuthSession(): Promise<AuthSessionResponse> {
	return client.api.auth.session.$get();
}

export async function logout(): Promise<void> {
	await client.api.auth.logout.$post();
}
