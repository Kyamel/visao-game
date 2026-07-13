/**
 * Browser fetch that renews an expired access token once, then retries.
 *
 * Access tokens are short-lived, so any authenticated call can come back 401
 * simply because time passed. A single retry after rotating the refresh token
 * hides that from callers.
 *
 * The in-flight promise is shared: several requests failing at the same instant
 * must rotate the refresh token *once*. The server tolerates a racing rotation,
 * but relying on that from our own client would be sloppy — and every extra
 * rotation shortens the window in which a genuinely stolen token is caught.
 */

let refreshing: Promise<boolean> | null = null;

async function rotateTokens(): Promise<boolean> {
	// Hard-coded on purpose: this is the one call that must NOT go through the
	// typed client, since the client routes 401s back here and that would loop.
	const response = await fetch('/api/auth/refresh', { method: 'POST' });
	return response.ok;
}

function refreshOnce(): Promise<boolean> {
	refreshing ??= rotateTokens().finally(() => {
		refreshing = null;
	});
	return refreshing;
}

export async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
	const response = await fetch(input, init);
	if (response.status !== 401) return response;

	const renewed = await refreshOnce();
	if (!renewed) return response;

	return fetch(input, init);
}
