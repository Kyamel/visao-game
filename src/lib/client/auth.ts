import { apiFetch } from '$lib/client/api';
import type { AuthSessionResponse } from '$lib/types';

/**
 * Answers 200 with `authenticated: false` rather than 401, so it never triggers
 * a token renewal — and does not need to. `hooks.server.ts` rotates an expired
 * token while rendering the page, so the cookies are already fresh here.
 */
export async function fetchAuthSession(): Promise<AuthSessionResponse> {
	const response = await fetch('/api/auth/session');
	if (!response.ok) {
		throw new Error(`Falha ao carregar sessao (${response.status})`);
	}

	return response.json();
}

export async function logout(): Promise<void> {
	const response = await apiFetch('/api/auth/logout', {
		method: 'POST',
		headers: { 'content-type': 'application/json' }
	});

	if (!response.ok) {
		throw new Error(`Falha ao encerrar sessão (${response.status})`);
	}
}
