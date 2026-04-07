import type { AuthSessionResponse } from '$lib/types';

export async function fetchAuthSession(): Promise<AuthSessionResponse> {
	const response = await fetch('/api/auth/session');
	if (!response.ok) {
		throw new Error(`Falha ao carregar sessao (${response.status})`);
	}

	return response.json();
}

export async function logout(): Promise<void> {
	const response = await fetch('/api/auth/logout', {
		method: 'POST',
		headers: { 'content-type': 'application/json' }
	});

	if (!response.ok) {
		throw new Error(`Falha ao encerrar sessão (${response.status})`);
	}
}
